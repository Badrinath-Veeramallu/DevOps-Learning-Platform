const { Z, F, B, P, K, S, chain, g } = require('./lib');
const RT1 = ['Destination       Target', '10.0.0.0/16       local', '0.0.0.0/0         Internet Gateway'];
const RT2 = ['Destination       Target', '10.0.0.0/16       local', '0.0.0.0/0         NAT Gateway'];
const hl = (a, i) => a.map((l, k) => (k === i ? [l, 'hl'] : l));
module.exports = { id: '04', title: 'AWS Networking: VPC, Subnets and Security Groups', subs: [
{ id: '04.1', title: 'Introduction to Amazon VPC', steps: [
  S('A Virtual Private Cloud (VPC) is an isolated virtual network inside AWS.', { vpc: Z('Amazon VPC', 50, 50, 90, 86) }),
  S('Resources such as EC2 instances and container workloads run inside that network.',
    { e1: B('EC2 instance', 30, 44, 'soft', null, 22), e2: B('Container workload', 68, 44, 'soft', null, 24) }),
  S('The VPC defines the network environment: its IP address range, its subnets and its routing.',
    { n1: P('IP address range', 26, 74, 'ok'), n2: P('subnets', 50, 74, 'ok'), n3: P('routing', 72, 74, 'ok') }),
 ], m: { h: 520, def: { vpc: g(50, 50, 92, 88), e1: g(50, 22, 56), e2: g(50, 42, 56), n1: g(50, 62), n2: g(50, 70), n3: g(50, 78) } } },
{ id: '04.2', title: 'VPC and CIDR Blocks', steps: [
  S('A VPC uses a CIDR block to define its range of IP addresses, for example 10.0.0.0/16.',
    { blk: B('10.0.0.0/16', 50, 36, 'brand', 'VPC CIDR block', 24) }),
  S('The /16 prefix fixes the network part of every address. The remaining bits are available for hosts.',
    { p1: P('first 16 bits → the network', 30, 72, 'soft'), p2: P('remaining bits → host addresses', 70, 72, 'ok') }),
  S('Plan ranges carefully: two networks with the same range cannot be connected without conflicts.',
    { blk: null, p1: null, p2: null, a: B('VPC A', 26, 40, 'ok', '10.0.0.0/16', 22), b: B('VPC B', 74, 40, 'bad', '10.0.0.0/16', 22) }, { edges: [['a', 'b', 'overlap', 'warn']] }),
  S('With different ranges, the networks can be connected safely.',
    { b: { tone: 'ok', sub: '10.1.0.0/16' } }, { edges: [['a', 'b', 'peer', 'ok']] }),
 ], m: { h: 520, def: { blk: g(50, 10, 56), p1: g(50, 30), p2: g(50, 38), a: g(50, 12, 60), b: g(50, 38, 60) } } },
{ id: '04.3', title: 'Public and Private Subnets', steps: [
  S('A subnet divides a VPC into smaller network segments.',
    { vpc: Z('VPC 10.0.0.0/16', 50, 50, 94, 90), pub: Z('Public subnet', 27, 54, 42, 66), prv: Z('Private subnet', 73, 54, 42, 66) }),
  S('A public subnet has a route to an Internet Gateway. A private subnet has no direct route.',
    { r1: P('route to Internet Gateway', 27, 78, 'ok'), r2: P('no direct internet route', 73, 78, 'warn') }),
  S('An internet-facing application fits a public subnet, while internal services run in private subnets.',
    { web: B('Web app', 27, 52, 'ok', 'internet-facing', 24), api: B('Internal service', 73, 52, 'soft', 'private', 24) }),
 ], m: { h: 640, def: { vpc: g(50, 50, 94, 92), pub: g(50, 27, 86, 38), prv: g(50, 70, 86, 38), r1: g(50, 40), r2: g(50, 82), web: g(50, 28, 56), api: g(50, 68, 56) } } },
{ id: '04.4', title: 'Internet Gateways and NAT Gateways', steps: [
  S('An Internet Gateway lets resources in a public subnet reach the internet, once routes and public addresses are set up.',
    { net: B('Internet', 8, 50, 'plain', null, 12), igw: B('Internet Gateway', 28, 50, 'brand', null, 16), web: B('Public subnet', 54, 26, 'ok', 'web app', 20) }, { edges: [['net', 'igw'], ['igw', 'web', 'route', 'ok']] }),
  S('A NAT Gateway in the public subnet lets private resources start outbound connections.',
    { nat: B('NAT Gateway', 54, 74, 'brand', 'in the public subnet', 20), prv: B('Private subnet', 86, 74, 'soft', 'internal app', 20) }, { edges: [['net', 'igw'], ['igw', 'web', 'route', 'ok'], ['prv', 'nat', 'outbound', 'ok'], ['nat', 'igw', 'to internet', 'ok']] }),
  S('It does not accept unsolicited inbound connections from the internet.',
    { no: P('No inbound from the internet', 70, 94, 'warn', '✋') }, { edges: [['net', 'igw'], ['igw', 'web', 'route', 'ok'], ['prv', 'nat', 'outbound', 'ok'], ['nat', 'igw', 'to internet', 'ok']] }),
 ], m: { h: 640, edges: { 1: [['net', 'igw'], ['igw', 'web', 'route', 'ok'], ['prv', 'nat', 'outbound', 'ok']], 2: [['net', 'igw'], ['igw', 'web', 'route', 'ok'], ['prv', 'nat', 'outbound', 'ok']] }, def: { net: g(50, 6, 36), igw: g(50, 22, 50), web: g(50, 38, 56), nat: g(50, 54, 56), prv: g(50, 70, 56), no: g(50, 88) } } },
{ id: '04.5', title: 'Route Tables', steps: [
  S('A route table says where network traffic is sent. This public subnet has two routes.',
    { p1: K('Route table · public subnet', RT1, 26, 28, 44), igw: B('Internet Gateway', 82, 18, 'soft', null, 20), loc: B('VPC (local)', 82, 48, 'soft', null, 20) }),
  S('10.0.0.0/16 → local: traffic inside the VPC stays inside the VPC.',
    { p1: { lines: hl(RT1, 1) }, loc: { tone: 'ok' } }, { edges: [['p1', 'loc', 'local', 'ok']] }),
  S('0.0.0.0/0 → Internet Gateway: the default route sends internet-bound traffic out through the gateway.',
    { p1: { lines: hl(RT1, 2) }, loc: { tone: 'soft' }, igw: { tone: 'ok' } }, { edges: [['p1', 'igw', 'default', 'ok']] }),
  S('A private subnet uses a NAT Gateway for outbound internet access instead.',
    { p2: K('Route table · private subnet', hl(RT2, 2), 26, 74, 44), nat: B('NAT Gateway', 82, 78, 'ok', null, 20), igw: { tone: 'soft' } }, { edges: [['p1', 'igw'], ['p2', 'nat', 'default', 'ok']] }),
 ], m: { h: 640, edges: { 3: [['p2', 'nat', 'default', 'ok']] }, def: { p1: g(50, 12, 94), igw: g(26, 30, 40), loc: g(74, 30, 40), p2: g(50, 58, 94), nat: g(50, 84, 56) } } },
{ id: '04.6', title: 'Security Groups', steps: [
  S('Security Groups act as virtual firewalls for AWS resources. They control inbound and outbound traffic.',
    { net: B('Internet', 8, 50, 'plain', null, 12), sg: Z('Security Group', 54, 50, 60, 88), inst: B('EC2 instance', 68, 50, 'soft', null, 20) }, { edges: [['net', 'inst']] }),
  S('Common rules: SSH on TCP port 22, HTTP on port 80 and HTTPS on port 443.',
    { r1: P('SSH · TCP 22', 38, 28, 'soft'), r2: P('HTTP · TCP 80', 38, 50, 'soft'), r3: P('HTTPS · TCP 443', 38, 72, 'soft') }, { edges: [['net', 'r2', '', 'ok']] }),
  S('Open only the ports the application needs, and restrict SSH to trusted IP addresses.',
    { r1: { text: 'SSH · 22 · trusted IPs', tone: 'ok' }, r2: { tone: 'ok' }, r3: { tone: 'ok' } }, { edges: [['net', 'r2', '', 'ok']] }),
 ], m: { h: 640, edges: { 1: [], 2: [] }, def: { net: g(50, 6, 36), sg: g(50, 48, 92, 70), inst: g(50, 66, 56), r1: g(50, 30), r2: g(50, 38), r3: g(50, 46) } } },
{ id: '04.7', title: 'Docker Container Networking on AWS', steps: [
  S('Container traffic passes through the EC2 network interface and is checked against Security Group rules.',
    { br: B('Browser', 8, 50, 'plain', null, 12), z: Z('EC2 instance', 50, 48, 58, 80), eni: B('Network interface', 36, 48, 'soft', 'public IP · port 80', 20) }, { edges: [['br', 'eni']] }),
  S('Port mapping exposes a container port on the EC2 port: -p 80:80 maps container port 80 to EC2 port 80.',
    { ct: B('nginx container', 66, 48, 'brand', 'port 80', 20) }, { edges: [['br', 'eni'], ['eni', 'ct', '-p 80:80', 'ok']], term: ['$ docker run -d -p 80:80 nginx'] }),
  S('Exposing an application securely needs both Docker networking and AWS VPC networking.',
    { ok: P('Docker ports + Security Group + subnet routing', 50, 94, 'ok', '✓') }, { edges: [['br', 'eni'], ['eni', 'ct', '-p 80:80', 'ok']] }),
 ], m: { h: 560, def: { br: g(50, 6, 36), z: g(50, 42, 92, 50), eni: g(50, 30, 60), ct: g(50, 52, 56), ok: g(50, 84, 0, 0, { text: 'Docker ports + Security Group + routes' }) } } },
]};
