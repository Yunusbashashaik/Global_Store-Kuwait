import { connect, isIPv4 } from 'node:net';

const host = 'sg2plzcpnl509065.prod.sin2.secureserver.net';

async function egress(request, timeout) {
  try {
    const response = await request('https://api.ipify.org?format=json', {
      signal: AbortSignal.timeout(timeout), redirect: 'error'
    });
    if (!response.ok) return 'unavailable';
    const { ip } = await response.json();
    return isIPv4(ip) ? ip : 'invalid response';
  } catch (error) {
    return error?.name === 'TimeoutError' ? 'timeout' : 'unavailable';
  }
}

// Only test a TCP connection. Never send SQL, credentials or app data.
function tcp(dial, timeout) {
  return new Promise(resolve => {
    const socket = dial({ host, port: 3306, family: 4 });
    const timer = setTimeout(() => finish('timeout'), timeout);
    function finish(status) {
      clearTimeout(timer);
      socket.destroy();
      resolve(status);
    }
    socket.once('connect', () => finish('connected'));
    socket.once('error', error => finish(
      ['ECONNREFUSED', 'ENOTFOUND', 'EAI_AGAIN', 'ETIMEDOUT', 'ENETUNREACH'].includes(error.code)
        ? error.code : 'unavailable'
    ));
  }).catch(() => 'unavailable');
}

export async function checkNetwork(request = fetch, dial = connect, timeout = 4000) {
  const [httpsIPv4, tcp3306] = await Promise.all([egress(request, timeout), tcp(dial, timeout)]);
  return { httpsIPv4, host, tcp3306 };
}
