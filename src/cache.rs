//! In-memory TTL cache for assembled dashboards, keyed by username.
//!
//! Entries expire `ttl_secs` after they are stored. Expired entries are
//! treated as misses and evicted lazily on access; there is no background
//! sweeper, so memory is bounded by the number of distinct usernames
//! requested since the process started.

use std::collections::HashMap;
use std::time::{Duration, Instant};

use tokio::sync::RwLock;

use crate::models::Dashboard;

pub struct Cache {
    entries: RwLock<HashMap<String, (Instant, Dashboard)>>,
    ttl: Duration,
}

impl Cache {
    pub fn new(ttl_secs: u64) -> Self {
        Self {
            entries: RwLock::new(HashMap::new()),
            ttl: Duration::from_secs(ttl_secs),
        }
    }

    /// Return a clone of the cached dashboard for `key` if present and
    /// still within its TTL; otherwise `None`.
    pub async fn get(&self, key: &str) -> Option<Dashboard> {
        {
            let entries = self.entries.read().await;
            match entries.get(key) {
                Some((stored_at, dashboard)) if stored_at.elapsed() < self.ttl => {
                    return Some(dashboard.clone());
                }
                Some(_) => {} // expired: fall through to eviction below
                None => return None,
            }
        }

        // Evict the expired entry. Re-check under the write lock in case a
        // concurrent `put` already replaced it with a fresh value.
        let mut entries = self.entries.write().await;
        match entries.get(key) {
            Some((stored_at, dashboard)) if stored_at.elapsed() < self.ttl => {
                Some(dashboard.clone())
            }
            Some(_) => {
                entries.remove(key);
                None
            }
            None => None,
        }
    }

    /// Store `value` under `key`, replacing any previous entry and
    /// restarting its TTL from now.
    pub async fn put(&self, key: String, value: Dashboard) {
        let mut entries = self.entries.write().await;
        entries.insert(key, (Instant::now(), value));
    }
}
