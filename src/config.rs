use std::env;

/// Runtime configuration loaded from environment variables.
#[derive(Debug, Clone)]
pub struct Config {
    pub host: String,
    pub port: u16,
    pub default_user: String,
    pub github_token: Option<String>,
    pub cache_ttl_secs: u64,
}

impl Config {
    /// Load configuration from the environment, falling back to defaults:
    /// `HOST=127.0.0.1`, `PORT=3000`, `GITHUB_USERNAME=keika-sy`,
    /// `GITHUB_TOKEN` (empty means `None`), `CACHE_TTL_SECS=300`.
    pub fn from_env() -> Self {
        let host = env::var("HOST")
            .ok()
            .map(|value| value.trim().to_owned())
            .filter(|value| !value.is_empty())
            .unwrap_or_else(|| "127.0.0.1".to_owned());

        let port = env::var("PORT")
            .ok()
            .and_then(|value| value.trim().parse::<u16>().ok())
            .unwrap_or(3000);

        let default_user = env::var("GITHUB_USERNAME")
            .ok()
            .map(|value| value.trim().to_owned())
            .filter(|value| !value.is_empty())
            .unwrap_or_else(|| "keika-sy".to_owned());

        let github_token = env::var("GITHUB_TOKEN")
            .ok()
            .map(|value| value.trim().to_owned())
            .filter(|value| !value.is_empty());

        let cache_ttl_secs = env::var("CACHE_TTL_SECS")
            .ok()
            .and_then(|value| value.trim().parse::<u64>().ok())
            .unwrap_or(300);

        Self {
            host,
            port,
            default_user,
            github_token,
            cache_ttl_secs,
        }
    }

    /// Socket address string (`host:port`) suitable for binding.
    pub fn addr(&self) -> String {
        format!("{}:{}", self.host, self.port)
    }
}

impl Default for Config {
    fn default() -> Self {
        Self::from_env()
    }
}
