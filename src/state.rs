use crate::cache::Cache;
use crate::config::Config;
use crate::error::AppError;
use crate::github::GitHubClient;
use std::sync::Arc;

/// Shared application state handed to every Axum handler.
///
/// Cheap to clone: all fields are `Arc`s, so cloning only bumps the
/// reference counts.
#[derive(Clone)]
pub struct AppState {
    pub config: Arc<Config>,
    pub github: Arc<GitHubClient>,
    pub cache: Arc<Cache>,
}

impl AppState {
    /// Build the shared state from the loaded configuration.
    ///
    /// Constructs the GitHub client (which can fail while building its
    /// HTTP client) and an empty response cache using the configured TTL.
    pub fn new(config: Config) -> Result<Self, AppError> {
        let github = GitHubClient::new(config.github_token.clone())?;
        let cache = Cache::new(config.cache_ttl_secs);

        Ok(Self {
            config: Arc::new(config),
            github: Arc::new(github),
            cache: Arc::new(cache),
        })
    }
}
