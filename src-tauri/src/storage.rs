use rusqlite::{params, Connection, OptionalExtension, TransactionBehavior};
use serde::{Deserialize, Serialize};
use std::{path::Path, sync::Mutex};
use tauri::{Manager, State};
use windows_sys::Win32::{
    Foundation::LocalFree,
    Security::Cryptography::{
        CryptProtectData, CryptUnprotectData, CRYPTPROTECT_UI_FORBIDDEN, CRYPT_INTEGER_BLOB,
    },
};

type Result<T> = std::result::Result<T, Box<dyn std::error::Error>>;
const ERROR: &str = "storage_unavailable";

#[derive(Default)]
pub struct Database(Mutex<Option<Connection>>);

#[derive(Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Brief {
    role: String,
    company: String,
    description: String,
    skills: String,
    experience: String,
    resume: String,
    #[serde(default, skip_serializing_if = "String::is_empty")]
    memory: String,
}

#[derive(Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct Skill {
    name: String,
    mentioned: bool,
}

#[derive(Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Profile {
    skills: Vec<Skill>,
    highlights: Vec<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    revision: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    vectors: Option<String>,
}

#[derive(Serialize)]
struct Meeting {
    id: String,
    brief: Brief,
    ended: bool,
    profile: Profile,
    version: i64,
}

#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Preferences {
    theme: String,
    sidebar_open: bool,
    privacy_reviewed: bool,
    audio_tested: bool,
    share_verified: bool,
    tab: String,
    appearance: serde_json::Value,
}

#[derive(Serialize)]
pub struct Workspace {
    meetings: Vec<Meeting>,
    preferences: Option<Preferences>,
}

#[derive(Deserialize)]
#[serde(tag = "kind", rename_all = "camelCase", deny_unknown_fields)]
pub enum Change {
    Prepare {
        id: String,
        brief: Brief,
        profile: Profile,
    },
    Index {
        id: String,
        revision: Option<String>,
        vectors: String,
    },
    Finish {
        id: String,
    },
    Delete {
        id: String,
    },
    Preferences {
        value: Preferences,
    },
}

// User-scoped Windows DPAPI. No plaintext fallback or application-managed key.
fn protect(mut bytes: Vec<u8>, encrypt: bool) -> Result<Vec<u8>> {
    use std::ptr::{null, null_mut};
    let input = CRYPT_INTEGER_BLOB {
        cbData: bytes.len().try_into()?,
        pbData: bytes.as_mut_ptr(),
    };
    let mut output = CRYPT_INTEGER_BLOB::default();
    // SAFETY: input owns its buffer for the call. DPAPI allocates the result with LocalAlloc.
    unsafe {
        let ok = if encrypt {
            CryptProtectData(
                &input,
                null(),
                null(),
                null(),
                null(),
                CRYPTPROTECT_UI_FORBIDDEN,
                &mut output,
            )
        } else {
            CryptUnprotectData(
                &input,
                null_mut(),
                null(),
                null(),
                null(),
                CRYPTPROTECT_UI_FORBIDDEN,
                &mut output,
            )
        };
        if ok == 0 || output.pbData.is_null() {
            return Err(ERROR.into());
        }
        let result = std::slice::from_raw_parts(output.pbData, output.cbData as usize).to_vec();
        LocalFree(output.pbData.cast());
        Ok(result)
    }
}

fn seal(value: &impl Serialize) -> Result<Vec<u8>> {
    protect(serde_json::to_vec(value)?, true)
}

fn decode<T: serde::de::DeserializeOwned>(blob: Vec<u8>) -> Result<T> {
    Ok(serde_json::from_slice(&protect(blob, false)?)?)
}

fn open(path: &Path) -> Result<Connection> {
    let mut db = Connection::open(path)?;
    db.execute_batch("PRAGMA foreign_keys=ON; PRAGMA secure_delete=ON; PRAGMA busy_timeout=3000;")?;
    let tx = db.transaction_with_behavior(TransactionBehavior::Immediate)?;
    match tx.query_row("PRAGMA user_version", [], |r| r.get::<_, i64>(0))? {
        0 => tx.execute_batch(
            "
            CREATE TABLE meetings (
              id TEXT PRIMARY KEY NOT NULL,
              brief BLOB NOT NULL,
              created_at INTEGER NOT NULL DEFAULT (unixepoch()),
              updated_at INTEGER NOT NULL DEFAULT (unixepoch()),
              ended_at INTEGER
            ) STRICT;
            CREATE TABLE agents (
              meeting_id TEXT PRIMARY KEY REFERENCES meetings(id) ON DELETE CASCADE,
              version INTEGER NOT NULL,
              profile BLOB NOT NULL
            ) STRICT;
            CREATE TABLE preferences (
              id INTEGER PRIMARY KEY CHECK(id=1),
              settings BLOB NOT NULL
            ) STRICT;
            PRAGMA user_version=1;
        ",
        )?,
        1 => (),
        _ => return Err(ERROR.into()),
    }
    tx.commit()?;
    Ok(db)
}

fn load(db: &mut Connection) -> Result<Workspace> {
    let tx = db.transaction()?;
    let settings = tx
        .query_row("SELECT settings FROM preferences WHERE id=1", [], |r| {
            r.get(0)
        })
        .optional()?;
    let mut meetings = Vec::new();
    {
        let mut statement = tx.prepare("SELECT m.id, m.brief, m.ended_at IS NOT NULL, a.profile, a.version
            FROM meetings m LEFT JOIN agents a ON a.meeting_id=m.id ORDER BY m.updated_at DESC, m.rowid DESC")?;
        let mut rows = statement.query([])?;
        while let Some(row) = rows.next()? {
            meetings.push(Meeting {
                id: row.get(0)?,
                brief: decode(row.get(1)?)?,
                ended: row.get(2)?,
                profile: decode(row.get(3)?)?,
                version: row.get(4)?,
            });
        }
    }
    tx.commit()?;
    Ok(Workspace {
        meetings,
        preferences: settings.map(decode).transpose()?,
    })
}

fn valid_meeting_id(id: &str) -> bool {
    id.len() == 36 && id.bytes().all(|b| b.is_ascii_hexdigit() || b == b'-')
}

fn write(db: &mut Connection, change: Change) -> Result<()> {
    let tx = db.transaction_with_behavior(TransactionBehavior::Immediate)?;
    let affected = match change {
        Change::Prepare { id, brief, profile } => {
            if !valid_meeting_id(&id)
                || brief.role.trim().is_empty()
                || (brief.resume.trim().is_empty() && brief.description.trim().is_empty())
                || brief.memory.encode_utf16().count() > 4000
                || profile.vectors.is_some()
                || serde_json::to_vec(&brief)?.len() > 500_000
                || serde_json::to_vec(&profile)?.len() > 500_000
            {
                return Err(ERROR.into());
            }
            tx.execute("INSERT INTO meetings(id, brief) VALUES(?1,?2)
                ON CONFLICT(id) DO UPDATE SET brief=excluded.brief, updated_at=unixepoch(), ended_at=NULL",
                params![id,seal(&brief)?])?;
            tx.execute("INSERT INTO agents(meeting_id,version,profile) VALUES(?1,1,?2)
                ON CONFLICT(meeting_id) DO UPDATE SET version=excluded.version, profile=excluded.profile",
                params![id,seal(&profile)?])?
        }
        Change::Index {
            id,
            revision,
            vectors,
        } => {
            if !valid_meeting_id(&id) || vectors.is_empty() || vectors.len() > 1_000_000 {
                return Err(ERROR.into());
            }
            // A late worker cannot insert a deleted row or overwrite a newer brief.
            let blob: Vec<u8> = tx.query_row(
                "SELECT profile FROM agents WHERE meeting_id=?1",
                [&id],
                |r| r.get(0),
            )?;
            let mut profile: Profile = decode(blob)?;
            if profile.revision != revision {
                return Err(ERROR.into());
            }
            profile.vectors = Some(vectors);
            tx.execute(
                "UPDATE agents SET profile=?1 WHERE meeting_id=?2",
                params![seal(&profile)?, id],
            )?
        }
        Change::Finish { id } => {
            if !valid_meeting_id(&id) {
                return Err(ERROR.into());
            }
            tx.execute(
                "UPDATE meetings SET ended_at=unixepoch(), updated_at=unixepoch() WHERE id=?1",
                [id],
            )?
        }
        Change::Delete { id } => {
            if !valid_meeting_id(&id) {
                return Err(ERROR.into());
            }
            tx.execute("DELETE FROM meetings WHERE id=?1", [id])?
        }
        Change::Preferences { value } => {
            if !matches!(value.theme.as_str(), "light" | "dark")
                || !matches!(value.tab.as_str(), "today" | "past")
                || !value.appearance.is_object()
                || serde_json::to_vec(&value.appearance)?.len() > 4096
            {
                return Err(ERROR.into());
            }
            tx.execute(
                "INSERT INTO preferences(id,settings) VALUES(1,?1)
                ON CONFLICT(id) DO UPDATE SET settings=excluded.settings",
                [seal(&value)?],
            )?
        }
    };
    if affected != 1 {
        return Err(ERROR.into());
    }
    tx.commit()?;
    Ok(())
}

impl Database {
    fn run<T>(
        &self,
        app: &tauri::AppHandle,
        f: impl FnOnce(&mut Connection) -> Result<T>,
    ) -> Result<T> {
        let mut slot = self.0.lock().map_err(|_| ERROR)?;
        if slot.is_none() {
            if crate::onboarding::required() {
                return Err("setup_required".into());
            }
            let dir = app.path().app_local_data_dir()?;
            std::fs::create_dir_all(&dir)?;
            *slot = Some(open(&dir.join("workspace.sqlite3"))?);
        }
        f(slot.as_mut().ok_or(ERROR)?)
    }
}

#[tauri::command]
pub async fn workspace_load(
    app: tauri::AppHandle,
    state: State<'_, Database>,
    auth: State<'_, crate::auth::Auth>,
) -> std::result::Result<Workspace, &'static str> {
    auth.require_session().await?;
    state.run(&app, load).map_err(|_| ERROR)
}

#[tauri::command]
pub async fn workspace_write(
    app: tauri::AppHandle,
    state: State<'_, Database>,
    auth: State<'_, crate::auth::Auth>,
    change: Change,
) -> std::result::Result<(), &'static str> {
    auth.require_session().await?;
    state.run(&app, |db| write(db, change)).map_err(|_| ERROR)
}

#[cfg(test)]
mod tests {
    use super::*;
    const ID: &str = "00000000-0000-4000-8000-000000000001";
    fn sample(text: &str) -> Change {
        Change::Prepare {
            id: ID.into(),
            brief: Brief {
                role: "Engineer".into(),
                company: String::new(),
                description: "Reporting".into(),
                skills: "SQL".into(),
                experience: "Two years".into(),
                resume: text.into(),
                memory: String::new(),
            },
            profile: Profile {
                skills: vec![Skill {
                    name: "SQL".into(),
                    mentioned: true,
                }],
                highlights: vec![text.into()],
                revision: None,
                vectors: None,
            },
        }
    }

    #[test]
    fn vector_writes_are_scoped_to_a_live_revision() {
        let mut db = open(std::path::Path::new(":memory:")).unwrap();
        let update = || Change::Index {
            id: ID.into(),
            revision: None,
            vectors: "synthetic-vector-marker".into(),
        };
        write(&mut db, sample("Synthetic brief")).unwrap();
        write(&mut db, update()).unwrap();
        let blob: Vec<u8> = db
            .query_row("SELECT profile FROM agents", [], |r| r.get(0))
            .unwrap();
        assert!(!blob.windows(23).any(|w| w == b"synthetic-vector-marker"));
        assert_eq!(
            load(&mut db).unwrap().meetings[0]
                .profile
                .vectors
                .as_deref(),
            Some("synthetic-vector-marker")
        );
        let mut edit = sample("Synthetic update");
        if let Change::Prepare { profile, .. } = &mut edit {
            profile.revision = Some("next".into());
        }
        write(&mut db, edit).unwrap();
        assert!(write(&mut db, update()).is_err());
        assert!(load(&mut db).unwrap().meetings[0].profile.vectors.is_none());
        write(&mut db, Change::Delete { id: ID.into() }).unwrap();
        assert!(write(&mut db, update()).is_err());
        assert!(load(&mut db).unwrap().meetings.is_empty());
    }

    #[test]
    fn persists_and_deletes_across_restarts() {
        let path = std::env::temp_dir().join(format!(
            "sidenote-test-{}-{}.sqlite3",
            std::process::id(),
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        let mut db = open(&path).unwrap();
        let marker = "Synthetic SQL fixture";
        let mut initial = sample(marker);
        if let Change::Prepare { brief, .. } = &mut initial {
            brief.memory = "Synthetic fact marker".into();
        }
        write(&mut db, initial).unwrap();
        write(&mut db, Change::Finish { id: ID.into() }).unwrap();
        write(
            &mut db,
            Change::Preferences {
                value: Preferences {
                    theme: "light".into(),
                    sidebar_open: false,
                    privacy_reviewed: true,
                    audio_tested: false,
                    share_verified: true,
                    tab: "past".into(),
                    appearance: serde_json::json!({"opacity":42}),
                },
            },
        )
        .unwrap();
        drop(db);
        assert!(!std::fs::read(&path)
            .unwrap()
            .windows(b"Synthetic fact marker".len())
            .any(|part| part == b"Synthetic fact marker"));
        assert!(!std::fs::read(&path)
            .unwrap()
            .windows(marker.len())
            .any(|part| part == marker.as_bytes()));
        let mut db = open(&path).unwrap();
        let data = load(&mut db).unwrap();
        let meeting = &data.meetings[0];
        assert!(meeting.ended);
        assert_eq!(meeting.brief.resume, marker);
        assert_eq!(meeting.brief.memory, "Synthetic fact marker");
        assert_eq!(meeting.profile.highlights[0], marker);
        let prefs = data.preferences.unwrap();
        assert!(prefs.privacy_reviewed && prefs.share_verified && !prefs.audio_tested);
        assert_eq!(prefs.appearance["opacity"], 42);
        write(&mut db, sample("Updated")).unwrap();
        let data = load(&mut db).unwrap();
        assert!(!data.meetings[0].ended);
        assert!(data.meetings[0].brief.memory.is_empty());
        assert_eq!(data.meetings[0].profile.highlights[0], "Updated");
        write(&mut db, Change::Delete { id: ID.into() }).unwrap();
        assert_eq!(
            db.query_row("SELECT count(*) FROM agents", [], |r| r.get::<_, i64>(0))
                .unwrap(),
            0
        );
        drop(db);
        let mut db = open(&path).unwrap();
        assert!(load(&mut db).unwrap().meetings.is_empty());
        db.execute_batch("PRAGMA user_version=99;").unwrap();
        drop(db);
        assert!(open(&path).is_err());
        let original = Connection::open(&path).unwrap();
        assert_eq!(
            original
                .query_row("PRAGMA user_version", [], |r| r.get::<_, i64>(0))
                .unwrap(),
            99
        );
        drop(original);
        std::fs::remove_file(path).unwrap();
    }

    #[test]
    fn rolls_back_failed_profile_and_rejects_invalid_ciphertext() {
        let mut db = open(Path::new(":memory:")).unwrap();
        db.execute_batch("CREATE TRIGGER reject_profile BEFORE INSERT ON agents BEGIN SELECT RAISE(ABORT,'rejected'); END;").unwrap();
        assert!(write(&mut db, sample("Rollback")).is_err());
        assert!(load(&mut db).unwrap().meetings.is_empty());
        assert!(decode::<Brief>(vec![1, 2, 3]).is_err());
    }

    #[test]
    fn rejects_malformed_ids_for_finish_and_delete() {
        let mut db = open(Path::new(":memory:")).unwrap();
        write(&mut db, sample("Keep me")).unwrap();
        for id in ["not-a-uuid", "00000000-0000-4000-8000-00000000000z"] {
            assert!(write(&mut db, Change::Finish { id: id.into() }).is_err());
            assert!(write(&mut db, Change::Delete { id: id.into() }).is_err());
        }
        let data = load(&mut db).unwrap();
        assert_eq!(data.meetings.len(), 1);
        assert!(!data.meetings[0].ended);
    }
}
