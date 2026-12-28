use super::{sources::Target, Signal};
use std::time::{Duration, Instant};
use wasapi::{AudioClient, Direction, SampleType, StreamMode, WaveFormat};

const RATE: usize = 48_000;
const STEREO_FRAME: usize = 8;
const BUFFER_BYTES: usize = RATE / 4 * STEREO_FRAME;

pub(super) struct Apartment;
impl Drop for Apartment {
    fn drop(&mut self) {
        // SAFETY: created after successful initialize_mta on the capture thread.
        // The audio client and every associated interface drop before this guard.
        unsafe { wasapi::deinitialize() }
    }
}

// One short packet at a time. No PCM enters the webview, logs or storage.
fn peak(packet: &[u8]) -> f32 {
    packet
        .as_chunks::<4>()
        .0
        .iter()
        .map(|sample| f32::from_le_bytes(*sample))
        .filter(|sample| sample.is_finite())
        .fold(0.0_f32, |max, sample| max.max(sample.abs()))
        .min(1.0)
}

pub(super) fn run(
    target: Option<Target>,
    source: super::Source,
    signal: &std::sync::Arc<Signal>,
) -> Result<(), &'static str> {
    wasapi::initialize_mta().ok().map_err(|_| "unavailable")?;
    let _apartment = Apartment;
    let microphone = if target.is_none() {
        Some(super::microphone::resolve(&source)?)
    } else {
        None
    };
    let mut client = if let Some(device) = &microphone {
        device.get_iaudioclient().map_err(|_| "mic_lost")?
    } else {
        AudioClient::new_application_loopback_client(source.pid, true).map_err(|_| "unavailable")?
    };
    let alive = || match (&target, &microphone) {
        (Some(process), None) => process.alive(),
        (None, Some(device)) => matches!(device.get_state(), Ok(wasapi::DeviceState::Active)),
        _ => false,
    };
    let format = WaveFormat::new(32, 32, SampleType::Float, RATE, 2, None);
    let mode = StreamMode::EventsShared {
        autoconvert: true,
        buffer_duration_hns: 0,
    };
    client
        .initialize_client(&format, Direction::Capture, mode, None)
        .map_err(|_| "unavailable")?;
    let event = client.set_get_eventhandle().map_err(|_| "unavailable")?;
    let input = client.get_audiocaptureclient().map_err(|_| "unavailable")?;
    let mut packet = vec![0_u8; BUFFER_BYTES];
    if !alive() {
        return Err("source_lost");
    }
    if !signal.permitted()? {
        return Ok(());
    }
    client.start_stream().map_err(|_| "unavailable")?;
    let mut speech = super::speech::Speech::start(signal.clone());
    if microphone.is_some() && speech.is_none() {
        let _ = client.stop_stream();
        return Err("speech_missing");
    }
    signal.status.lock().unwrap().speech = speech.is_some();
    signal.live();
    let result = (|| {
        let mut level = 0.0_f32;
        let mut tick = Instant::now();
        let mut last_event = Instant::now();
        while signal.permitted()? {
            if microphone.is_some() && !signal.status.lock().unwrap().speech {
                return Err("mic_lost");
            }
            if !alive() {
                return Err("source_lost");
            }
            if event.wait_for_event(50).is_ok() {
                last_event = Instant::now();
                while input
                    .get_next_packet_size()
                    .map_err(|_| "stream_lost")?
                    .unwrap_or(0)
                    > 0
                {
                    if !signal.permitted()? {
                        return Ok(());
                    }
                    let (frames, flags) = input
                        .read_from_device(&mut packet)
                        .map_err(|_| "stream_lost")?;
                    if frames == 0 {
                        break;
                    }
                    let bytes = &mut packet[..frames as usize * STEREO_FRAME];
                    if !flags.flags.silent {
                        level = level.max(peak(bytes));
                    } else {
                        bytes.fill(0);
                    }
                    if let Some(engine) = &mut speech {
                        engine.feed(bytes);
                    }
                    bytes.fill(0);
                }
            } else if last_event.elapsed() > Duration::from_secs(5) {
                return Err("stream_lost");
            }
            if tick.elapsed() >= Duration::from_millis(100) {
                // A square-root scale makes quiet speech readable on the meter.
                signal.level((level.sqrt() * 100.0).round() as u8);
                level = 0.0;
                tick = Instant::now();
            }
        }
        Ok(())
    })();
    let _ = client.stop_stream();
    packet.fill(0);
    result
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn peak_handles_both_channels_silence_and_invalid_samples() {
        let packet: Vec<_> = [f32::NAN, -0.25, 0.1, f32::INFINITY]
            .into_iter()
            .flat_map(f32::to_le_bytes)
            .collect();
        assert_eq!(peak(&packet), 0.25);
        assert_eq!(peak(&[0; 64]), 0.0);
        assert_eq!(peak(&2.0_f32.to_le_bytes()), 1.0);
    }
}
