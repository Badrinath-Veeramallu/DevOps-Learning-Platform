const { Z, F, B, P, K, S, chain, g } = require('./lib');
const FM = [['General Purpose', 'balanced CPU and memory'], ['Compute Optimized', 'CPU-intensive applications'], ['Memory Optimized', 'memory-intensive workloads'], ['Storage Optimized', 'high storage performance'], ['Accelerated Computing', 'GPUs and other accelerators']];
const fx = [16, 50, 84, 33, 67], fy = [30, 30, 30, 68, 68];
const fm = (i) => B(FM[i][0], fx[i], fy[i], 'soft', FM[i][1], 28);
const WN = ['Open EC2', 'Launch Instance', 'Choose an AMI', 'Instance type', 'Key pair', 'Network + security group', 'Storage', 'Launch'];
const wx = [14, 38, 62, 86, 86, 62, 38, 14], wy = [28, 28, 28, 28, 68, 68, 68, 68];
const wz = (i, t) => B(`${i + 1} · ${WN[i]}`, wx[i], wy[i], t, null, 20);
const wm = (i) => g(50, 6 + 10.5 * i, 0, 0, { k: 'pill' });
module.exports = { id: '03', title: 'Amazon EC2: Running Docker on AWS', subs: [
{ id: '03.1', title: 'Introduction to Amazon EC2', steps: [
  S('Amazon EC2 provides virtual servers in the AWS cloud.', { ec2: B('Amazon EC2', 50, 26, 'brand', 'virtual servers', 22) }),
  S('Instances can run applications, websites, databases and Docker containers.',
    { k1: P('applications', 16, 64, 'soft'), k2: P('websites', 38, 64, 'soft'), k3: P('databases', 62, 64, 'soft'), k4: P('Docker containers', 85, 64, 'soft') }, { edges: [['ec2', 'k1'], ['ec2', 'k2'], ['ec2', 'k3'], ['ec2', 'k4']] }),
  S('You choose the operating system, instance type, storage and networking configuration.',
    { k1: null, k2: null, k3: null, k4: null, o1: B('Operating system', 14, 64, 'soft', null, 18), o2: B('Instance type', 38, 64, 'soft', null, 18), o3: B('Storage', 62, 64, 'soft', null, 18), o4: B('Networking', 86, 64, 'soft', null, 18) }, { edges: [['ec2', 'o1'], ['ec2', 'o2'], ['ec2', 'o3'], ['ec2', 'o4']] }),
 ], m: { h: 560, edges: { 1: [], 2: [] }, def: { ec2: g(50, 8, 50), k1: g(50, 26), k2: g(50, 34), k3: g(50, 42), k4: g(50, 50), o1: g(26, 30, 42), o2: g(74, 30, 42), o3: g(26, 46, 42), o4: g(74, 46, 42) } } },
{ id: '03.2', title: 'EC2 Instance Types', steps: [
  S('EC2 offers instance families for different workloads. General Purpose balances CPU and memory; Compute Optimized suits CPU-heavy apps.',
    { f1: fm(0), f2: fm(1) }),
  S('Memory Optimized is for memory-intensive work; Storage Optimized for high storage performance.', { f3: fm(2), f4: fm(3) }),
  S('Accelerated Computing adds hardware accelerators such as GPUs. Match the family to the workload.',
    { f5: fm(4), ok: P('Match the family to the workload', 50, 92, 'ok', '✓') }),
 ], m: { h: 640, def: { f1: g(50, 8, 70), f2: g(50, 24, 70), f3: g(50, 40, 70), f4: g(50, 56, 70), f5: g(50, 72, 70), ok: g(50, 90) } } },
{ id: '03.3', title: 'Amazon Machine Images (AMIs)', steps: [
  S('An AMI is a template used to launch EC2 instances.', { ami: B('Ubuntu AMI', 20, 50, 'brand', 'template', 20) }),
  S('It contains the operating system and software configuration needed to create an instance.',
    { p1: P('operating system', 52, 30, 'soft'), p2: P('software configuration', 52, 70, 'soft') }, { edges: [['ami', 'p1'], ['ami', 'p2']] }),
  S('Launching from the AMI creates an instance: an Ubuntu AMI gives you an Ubuntu Linux server.',
    { ins: B('EC2 instance', 86, 50, 'ok', 'Ubuntu Linux server', 22) }, { edges: [['ami', 'p1'], ['ami', 'p2'], ['ami', 'ins', 'launch', 'ok']] }),
 ], m: { h: 560, edges: { 1: [], 2: [] }, def: { ami: g(50, 8, 50), p1: g(50, 26), p2: g(50, 34), ins: g(50, 56, 56) } } },
{ id: '03.4', title: 'Launch an EC2 Instance', steps: [
  S('In the console, open the EC2 service, select Launch Instance and choose an AMI.',
    { n1: wz(0, 'ok'), n2: wz(1, 'ok'), n3: wz(2, 'brand') }, { edges: chain(['n1', 'n2', 'n3']) }),
  S('Select an instance type and configure a key pair.',
    { n3: { tone: 'ok' }, n4: wz(3, 'ok'), n5: wz(4, 'brand') }, { edges: chain(['n1', 'n2', 'n3', 'n4', 'n5'], 'ok') }),
  S('Configure networking and security groups, then storage.',
    { n5: { tone: 'ok' }, n6: wz(5, 'ok'), n7: wz(6, 'brand') }, { edges: chain(['n1', 'n2', 'n3', 'n4', 'n5', 'n6', 'n7'], 'ok') }),
  S('Launch the instance.',
    { n7: { tone: 'ok' }, n8: wz(7, 'ok'), run: P('Instance launched and running', 50, 48, 'ok', '✓') }, { edges: chain(['n1', 'n2', 'n3', 'n4', 'n5', 'n6', 'n7', 'n8'], 'ok') }),
 ], m: { h: 640, def: { n1: wm(0), n2: wm(1), n3: wm(2), n4: wm(3), n5: wm(4), n6: wm(5), n7: wm(6), n8: wm(7), run: g(50, 93) } } },
{ id: '03.5', title: 'Connect to an EC2 Instance Using SSH', steps: [
  S('To connect with SSH you need the private key file, and its permissions must be strict.',
    { key: F('my-key.pem', 14, 34, 'warn', '-rw-r--r--', 14) }),
  S('chmod 400 makes the key readable only by you.',
    { key: { tone: 'ok', sub: '-r--------' } }, { term: ['$ chmod 400 my-key.pem'] }),
  S('Connect with ssh -i, the key file, the username and the instance public IP.',
    { lp: B('Your laptop', 14, 72, 'plain', null, 18), ec2: B('EC2 instance', 72, 54, 'soft', 'EC2_PUBLIC_IP', 22) }, { edges: [['key', 'lp', 'uses', 'dash'], ['lp', 'ec2', 'ssh -i', 'ok']], term: ['$ ssh -i my-key.pem ubuntu@EC2_PUBLIC_IP'] }),
  S('The username depends on the AMI being used, for example ubuntu for an Ubuntu AMI.',
    { un: P('Username depends on the AMI: ubuntu@…', 60, 90, 'soft') }, { edges: [['key', 'lp', 'uses', 'dash'], ['lp', 'ec2', 'ssh -i', 'ok']] }),
 ], m: { h: 560, def: { key: g(50, 8, 38), lp: g(50, 28, 44), ec2: g(50, 52, 56), un: g(50, 76, 0, 0, { text: 'Username depends on the AMI' }) } } },
{ id: '03.6', title: 'Install Docker on EC2', steps: [
  S('After connecting to the Ubuntu instance, update the package list.',
    { z: Z('EC2 instance · Ubuntu', 50, 48, 96, 60), a: B('apt update', 13, 48, 'brand', 'refresh package list', 20), b: B('Install Docker', 38, 48, 'plain', 'apt install docker.io', 20), c: B('Start Docker', 62, 48, 'plain', 'start now and at boot', 20), d: B('Verify', 87, 48, 'plain', 'docker --version', 20) }, { edges: chain(['a', 'b', 'c', 'd']), term: ['$ sudo apt update'] }),
  S('Install Docker with apt install docker.io -y.',
    { a: { tone: 'ok' }, b: { tone: 'brand' } }, { edges: [['a', 'b', '', 'ok'], ['b', 'c'], ['c', 'd']], term: ['$ sudo apt install docker.io -y'] }),
  S('Start Docker and enable it so it also starts at boot.',
    { b: { tone: 'ok' }, c: { tone: 'brand' } }, { edges: [['a', 'b', '', 'ok'], ['b', 'c', '', 'ok'], ['c', 'd']], term: ['$ sudo systemctl start docker', '$ sudo systemctl enable docker'] }),
  S('Verify the installation with docker --version.',
    { c: { tone: 'ok' }, d: { tone: 'ok' } }, { edges: chain(['a', 'b', 'c', 'd'], 'ok'), term: ['$ docker --version', 'Docker version 24.0.7'] }),
 ], m: { h: 560, def: { z: g(50, 44, 92, 84), a: g(50, 12, 60), b: g(50, 30, 60), c: g(50, 48, 60), d: g(50, 66, 60) } } },
{ id: '03.7', title: 'Run Docker Containers on EC2', steps: [
  S('docker pull downloads the nginx image from the registry.',
    { img: B('nginx image', 14, 36, 'soft', 'from Docker Hub', 20) }, { term: ['$ sudo docker pull nginx'] }),
  S('docker run -d starts a container named web-server and maps port 80 to port 80.',
    { ct: B('web-server', 50, 36, 'brand', 'container · port 80', 22) }, { edges: [['img', 'ct', 'docker run', 'ok']], term: ['$ sudo docker run -d \\', '  --name web-server -p 80:80 nginx'] }),
  S('docker ps lists the running containers.',
    { ct: { tone: 'ok', sub: 'Up · port 80' } }, { edges: [['img', 'ct', 'docker run', 'ok']], term: ['$ sudo docker ps'] }),
  S('The app is reachable at the EC2 public IP only if the Security Group allows inbound HTTP.',
    { us: B('Browser', 86, 36, 'plain', null, 16), sg: P('Security Group must allow HTTP 80', 64, 80, 'warn', '!') }, { edges: [['img', 'ct', 'docker run', 'ok'], ['us', 'ct', 'EC2 public IP', 'ok']] }),
 ], m: { h: 560, def: { img: g(50, 8, 50), ct: g(50, 30, 56), us: g(50, 54, 40), sg: g(50, 74) } } },
{ id: '03.8', title: 'Manage Docker Containers on EC2', steps: [
  S('docker logs shows the output of a container.',
    { ct: B('web-server', 50, 28, 'ok', 'running', 22), c1: P('logs', 20, 56, 'brand'), c2: P('stop', 40, 56, 'soft'), c3: P('start', 60, 56, 'soft'), c4: P('rm -f', 80, 56, 'soft'), p: K('docker logs web-server', ['172.31.5.10 GET / 200', '172.31.5.10 GET /favicon 404', 'nginx: worker process started'], 50, 84, 48) }, { term: ['$ sudo docker logs web-server'] }),
  S('docker stop stops the container.',
    { ct: { tone: 'dim', sub: 'stopped' }, c1: { tone: 'soft' }, c2: { tone: 'brand' }, p: null }, { term: ['$ sudo docker stop web-server'] }),
  S('docker start starts the same container again.',
    { ct: { tone: 'ok', sub: 'running' }, c2: { tone: 'soft' }, c3: { tone: 'brand' } }, { term: ['$ sudo docker start web-server'] }),
  S('docker rm -f removes it, even while it is running.',
    { ct: null, c3: { tone: 'soft' }, c4: { tone: 'bad' }, gone: P('web-server removed', 50, 28, 'bad', '!') }, { term: ['$ sudo docker rm -f web-server'] }),
 ], m: { h: 560, def: { ct: g(50, 8, 56), c1: g(50, 24), c2: g(50, 31), c3: g(50, 38), c4: g(50, 45), p: g(50, 72, 94), gone: g(50, 8) } } },
]};
