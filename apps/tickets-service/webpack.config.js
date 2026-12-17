const path = require('path');

module.exports = (options) => ({
  ...options,
  output: {
    ...options.output,
    path: path.resolve(__dirname, 'dist'),
    filename: 'main.js',
  },
});
