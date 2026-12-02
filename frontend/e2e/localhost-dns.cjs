// Chromium resolves *.localhost itself; Node's request client needs the same mapping on Windows.
const dns = require('node:dns')
const lookup = dns.lookup
const promiseLookup = dns.promises.lookup
function addressFor(options) {
  const family = options === 6 || options?.family === 6 ? 6 : 4
  const address = family === 6 ? '::1' : '127.0.0.1'
  return options?.all ? [{ address, family }] : { address, family }
}
dns.lookup = function (hostname, options, callback) {
  if (hostname !== 'seo-professional.localhost') return lookup.apply(this, arguments)
  if (typeof options === 'function') { callback = options; options = {} }
  const result = addressFor(options)
  queueMicrotask(() => callback(null, options?.all ? result : result.address, result.family))
}
dns.promises.lookup = async function (hostname, options) {
  return hostname === 'seo-professional.localhost' ? addressFor(options) : promiseLookup.call(this, hostname, options)
}
