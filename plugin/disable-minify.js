const { withAppBuildGradle } = require('expo/config-plugins');

module.exports = function disableMinify(config) {
  return withAppBuildGradle(config, (cfg) => {
    cfg.modResults.contents = cfg.modResults.contents.replace(
      /minifyEnabled\s+true/g,
      'minifyEnabled false'
    );
    return cfg;
  });
};
