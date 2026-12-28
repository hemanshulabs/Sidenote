//! Only explicit Test Overlay input selection can enter this route.
use super::{capture::Apartment, Source};
use sha2::{Digest, Sha256};
use wasapi::{Device, DeviceEnumerator, Direction};

fn devices() -> Result<Vec<(Source, Device)>, &'static str> {
    let collection = DeviceEnumerator::new()
        .and_then(|e| e.get_device_collection(Direction::Capture))
        .map_err(|_| "mic_lost")?;
    Ok((&collection)
        .into_iter()
        .flatten()
        .filter_map(|device| {
            let id = device.get_id().ok()?;
            let source = Source {
                kind: "microphone".into(),
                pid: 0,
                stamp: format!("{:x}", Sha256::digest(id.as_bytes())),
            };
            Some((source, device))
        })
        .collect())
}

pub(super) fn list() -> Result<Vec<(Source, String)>, &'static str> {
    wasapi::initialize_mta().ok().map_err(|_| "mic_lost")?;
    let _apartment = Apartment;
    Ok(devices()?
        .into_iter()
        .filter_map(|(source, device)| Some((source, device.get_friendlyname().ok()?)))
        .collect())
}

pub(super) fn resolve(source: &Source) -> Result<Device, &'static str> {
    devices()?
        .into_iter()
        .find(|(candidate, _)| candidate == source)
        .map(|(_, device)| device)
        .ok_or("mic_lost")
}

#[test]
#[ignore = "enumerates active Windows capture devices without opening a stream"]
fn enumerate_inputs_without_capture() {
    let available = list().expect("enumeration failed");
    assert!(!available.is_empty(), "no input devices found");
    wasapi::initialize_mta()
        .ok()
        .expect("COM initialization failed");
    let _apartment = Apartment;
    for (mut input, _) in available {
        assert!(resolve(&input).is_ok());
        input.stamp = "0".repeat(64);
        assert!(resolve(&input).is_err());
    }
}
