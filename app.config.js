// Extiende app.json. WEB_BASE_URL solo se usa al publicar la web en una subcarpeta (p. ej. GitHub Pages: /nutriplan).
module.exports = ({ config }) => {
  const baseUrl = (process.env.WEB_BASE_URL ?? '').replace(/\/+$/, '');
  return baseUrl ? { ...config, experiments: { ...config.experiments, baseUrl } } : config;
};
