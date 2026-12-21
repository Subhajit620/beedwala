/**
 * Detects known search engine crawlers and social link-preview bots
 * so public pages remain indexable (skipping fullscreen splash loaders
 * and visitor login walls for verified crawlers).
 */
const BOT_UA_REGEX =
  /googlebot|google-inspectiontool|adsbot-google|bingbot|slurp|duckduckbot|baiduspider|yandexbot|sogou|exabot|facebot|facebookexternalhit|ia_archiver|twitterbot|rogerbot|linkedinbot|embedly|quora link preview|showyoubot|outbrain|pinterest|slackbot|vkshare|w3c_validator|whatsapp|applebot|semrushbot|ahrefsbot|mj12bot|dotbot|petalbot|gptbot|oai-searchbot|claudebot|perplexitybot/i;

export function isSearchEngineBot() {
  if (typeof navigator === "undefined" || !navigator.userAgent) {
    return false;
  }
  return BOT_UA_REGEX.test(navigator.userAgent);
}
