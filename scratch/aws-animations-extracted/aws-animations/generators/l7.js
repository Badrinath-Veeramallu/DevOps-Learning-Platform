const { Z, F, B, P, K, S, chain, g } = require('./lib');
const bar = (a, v) => Object.assign(a, { bar: v });
const PB = ['Versioned image tags', 'Private ECR repositories', 'IAM roles · least privilege', 'Secure secrets', 'Health checks', 'Logs to CloudWatch', 'Private subnets (internal)', 'Monitor CPU and memory', 'Plan rollbacks'];
const pbx = (i) => P(PB[i], [18, 50, 82][i % 3], [30, 52, 74][Math.floor(i / 3)], 'soft');
const FN = ['Local application', 'Docker build', 'Amazon ECR', 'Amazon ECS', 'AWS Fargate', 'Running application', 'Amazon CloudWatch'];
const fx = [14, 38, 62, 86, 86, 62, 38], fy = [26, 26, 26, 26, 66, 66, 66];
const fz = (i, t) => B(FN[i], fx[i], fy[i], t, null, 20);
const fm = (i) => g(50, 6 + 12 * i, 0, 0, { k: 'pill', text: `${i + 1} · ${FN[i]}` });
const TASKS = ['1  build the Docker image', '2  create an ECR repository', '3  push the image to ECR', '4  create an ECS cluster', '5  configure a task definition', '6  deploy with Fargate', '7  configure networking + access', '8  verify the running application', '9  inspect logs in CloudWatch', '10 test health and troubleshoot'];
module.exports = { id: '07', title: 'Monitoring and Production Docker on AWS', subs: [
{ id: '07.1', title: 'Introduction to Amazon CloudWatch', steps: [
  S('AWS resources and containers constantly produce metrics, logs and events.',
    { s1: B('EC2', 14, 22, 'soft', null, 18), s2: B('ECS tasks', 14, 50, 'soft', null, 18), s3: B('Containers', 14, 78, 'soft', null, 18) }),
  S('Amazon CloudWatch collects and analyzes them in one place.',
    { cw: B('Amazon CloudWatch', 58, 50, 'brand', 'metrics · logs · events', 24) }, { edges: [['s1', 'cw'], ['s2', 'cw'], ['s3', 'cw']] }),
  S('Teams use it to watch infrastructure and application performance through dashboards and alarms.',
    { d: P('Dashboards', 90, 36, 'ok'), a: P('Alarms', 90, 64, 'ok') }, { edges: [['s1', 'cw'], ['s2', 'cw'], ['s3', 'cw'], ['cw', 'd'], ['cw', 'a']] }),
 ], m: { h: 640, def: { s1: g(17, 8, 28), s2: g(50, 8, 28), s3: g(83, 8, 28), cw: g(50, 32, 56), d: g(30, 56), a: g(70, 56) } } },
{ id: '07.2', title: 'Container Logging', steps: [
  S('Container logs help troubleshoot application errors. On a single host you read them with docker logs.',
    { ct: B('Container', 14, 30, 'brand', 'web-server', 20), p: K('docker logs CONTAINER_NAME', ['Server started on :80', 'GET /health 200', 'ERROR database timeout'], 50, 76, 46) }, { term: ['$ docker logs CONTAINER_NAME'] }),
  S('On ECS, the logging configuration in the task definition sends them to CloudWatch Logs.',
    { lg: B('Log driver', 46, 30, 'soft', 'awslogs · task definition', 24), cwl: B('CloudWatch Logs', 84, 30, 'ok', 'log group /ecs/web', 22) }, { edges: [['ct', 'lg'], ['lg', 'cwl', 'ship', 'ok']] }),
  S('The same lines can now be searched and kept in CloudWatch, even after the container is gone.',
    { p: { title: 'CloudWatch Logs · /ecs/web', lines: ['Server started on :80', 'GET /health 200', ['ERROR database timeout', 'hl']] } }, { edges: [['ct', 'lg'], ['lg', 'cwl', 'ship', 'ok']] }),
 ], m: { h: 640, def: { ct: g(50, 8, 44), lg: g(50, 26, 56), cwl: g(50, 44, 56), p: g(50, 72, 94) } } },
{ id: '07.3', title: 'Monitor CPU and Memory Usage', steps: [
  S('Monitoring CPU and memory shows where resource bottlenecks are.',
    { cpu: bar(B('CPU', 30, 36, 'ok', '45% used', 22), 45), mem: bar(B('Memory', 70, 36, 'ok', '60% used', 22), 60) }),
  S('When CPU climbs close to its limit, the application slows down.',
    { cpu: { tone: 'warn', sub: '92% used', bar: 92 } }),
  S('A CloudWatch alarm on these metrics can send an alert before users notice.',
    { al: B('CloudWatch alarm', 30, 78, 'bad', 'CPU > 80% → alert', 26) }, { edges: [['cpu', 'al', 'alarm', 'warn']] }),
 ], m: { h: 520, def: { mem: g(50, 10, 64), cpu: g(50, 30, 64), al: g(50, 56, 64) } } },
{ id: '07.4', title: 'Container Health Checks', steps: [
  S('Health checks tell whether the application inside a container really works. Docker supports them in the Dockerfile.',
    { p: K('Dockerfile', ['HEALTHCHECK --interval=30s \\', '  --timeout=5s \\', '  --retries=3 \\', '  CMD curl -f http://localhost/ || exit 1'], 28, 32, 44), ct: B('Container', 80, 32, 'ok', 'healthy', 20) }),
  S('Docker runs the command every 30 seconds and waits up to 5 seconds for an answer.',
    { h1: P('interval 30s · how often', 26, 76, 'soft'), h2: P('timeout 5s · max wait', 50, 76, 'soft'), h3: P('retries 3 · failures allowed', 78, 76, 'soft') }, { edges: [['p', 'ct', 'every 30s', 'ok']] }),
  S('After three failed retries the container is marked unhealthy.',
    { ct: { tone: 'bad', sub: 'unhealthy' }, h3: { tone: 'warn' } }, { edges: [['p', 'ct', 'failing', 'warn']] }),
  S('This makes it easy to spot containers whose application stopped responding.',
    { ok: P('Unresponsive containers are easy to spot', 50, 92, 'ok', '✓') }, { edges: [['p', 'ct', 'failing', 'warn']] }),
 ], m: { h: 640, def: { p: g(50, 14, 94), ct: g(50, 40, 50), h1: g(50, 56), h2: g(50, 64), h3: g(50, 72), ok: g(50, 88, 0, 0, { text: 'Spot unresponsive containers' }) } } },
{ id: '07.5', title: 'ECS Service Scaling', steps: [
  S('An ECS service can change how many tasks run, based on demand. At normal load: two tasks.',
    { sv: B('ECS service', 50, 22, 'brand', 'desired tasks', 22), t2: B('Task', 42, 66, 'ok', null, 14), t3: B('Task', 58, 66, 'ok', null, 14) }, { edges: [['sv', 't2'], ['sv', 't3']] }),
  S('When CPU utilization gets high, the service adds tasks.',
    { cp: P('CPU 85% → scale out', 82, 22, 'warn', '!'), t1: B('Task', 26, 66, 'ok', null, 14), t4: B('Task', 74, 66, 'ok', null, 14) }, { edges: [['sv', 't1'], ['sv', 't2'], ['sv', 't3'], ['sv', 't4']] }),
  S('When demand drops, it removes tasks again, keeping availability while saving resources.',
    { cp: { text: 'CPU 25% → scale in', tone: 'ok', ic: '✓' }, t1: null, t4: null }, { edges: [['sv', 't2'], ['sv', 't3']] }),
 ], m: { h: 560, def: { sv: g(50, 8, 56), t1: g(14, 40, 20), t2: g(38, 40, 20), t3: g(62, 40, 20), t4: g(86, 40, 20), cp: g(50, 62, 0, 0, { text: 'CPU 85%: scale out' }) }, ov: { 2: { cp: { text: 'CPU 25%: scale in' } } } } },
{ id: '07.6', title: 'Production Deployment Best Practices', steps: [
  S('Use versioned image tags, private ECR repositories, and IAM roles with least privilege.',
    { p1: pbx(0), p2: pbx(1), p3: pbx(2) }),
  S('Store sensitive values securely, configure health checks, and send logs to CloudWatch.',
    { p4: pbx(3), p5: pbx(4), p6: pbx(5) }),
  S('Keep internal services in private subnets, monitor CPU and memory, and plan rollback procedures.',
    { p7: pbx(6), p8: pbx(7), p9: pbx(8), p1: { tone: 'ok' }, p2: { tone: 'ok' }, p3: { tone: 'ok' }, p4: { tone: 'ok' }, p5: { tone: 'ok' }, p6: { tone: 'ok' }, p7: { tone: 'ok' }, p8: { tone: 'ok' }, p9: { tone: 'ok' } }),
 ], m: { h: 640, def: Object.fromEntries(PB.map((t, i) => ['p' + (i + 1), g(50, 6 + 10.5 * i)])) } },
{ id: '07.7', title: 'Final Project: Deploy a Docker Application on AWS', steps: [
  S('The project flows from a local application, through a Docker build, into Amazon ECR and Amazon ECS.',
    { n1: fz(0, 'ok'), n2: fz(1, 'ok'), n3: fz(2, 'ok'), n4: fz(3, 'brand') }, { edges: chain(['n1', 'n2', 'n3', 'n4']) }),
  S('ECS runs it on Fargate as a running application, and CloudWatch monitors it.',
    { n4: { tone: 'ok' }, n5: fz(4, 'ok'), n6: fz(5, 'ok'), n7: fz(6, 'brand') }, { edges: chain(['n1', 'n2', 'n3', 'n4', 'n5', 'n6', 'n7']) }),
  S('Ten tasks take you through it, from the Docker image to troubleshooting.',
    { n1: null, n2: null, n3: null, n4: null, n5: null, n6: null, n7: null, p: K('Project tasks', TASKS, 50, 46, 48) }),
  S('The goal: understand how Docker images are stored, deployed, executed and monitored on AWS.',
    { p: { lines: TASKS.map((l) => [l, 'add']) }, ok: P('Stored · deployed · executed · monitored', 50, 90, 'ok', '✓') }),
 ], m: { h: 640, def: { n1: fm(0), n2: fm(1), n3: fm(2), n4: fm(3), n5: fm(4), n6: fm(5), n7: fm(6), p: g(50, 40, 94), ok: g(50, 70, 0, 0, { text: 'Stored · deployed · run · monitored' }) } } },
]};
