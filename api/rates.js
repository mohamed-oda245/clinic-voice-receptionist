// GET /api/rates -> the call-cost rate table the page uses for its summary card.
// Single source of truth: lib/cost.js.
module.exports = function handler(req, res) {
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.status(200).json(require('../lib/cost').RATES);
};
