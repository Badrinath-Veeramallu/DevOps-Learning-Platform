const { Z, F, B, P, K, S, chain, g } = require('./lib');
const DN = ['Build the Docker image', 'Push to Amazon ECR', 'Create an ECS cluster', 'Task definition (ECR image)', 'Networking + IAM roles', 'Create an ECS service', 'Verify it is running'];
const dx = [14, 38, 62, 86, 86, 62, 38], dy = [28, 28, 28, 28, 68, 68, 68];
const dz = (i, t) => B(`${i + 1} · ${DN[i]}`, dx[i], dy[i], t, null, 20);
const dm = (i) => g(50, 6 + 12 * i, 0, 0, { k: 'pill' });
module.exports = { id: '06', title: 'Amazon ECS and AWS Fargate', subs: [
{ id: '06.1', title: 'Container Orchestration and Amazon ECS', steps: [
  S('Running a few Docker containers by hand is manageable.',
    { you: B('You', 50, 16, 'plain', 'run by hand', 16), c1: B('container', 16, 64, 'soft', null, 16), c2: B('container', 50, 64, 'soft', null, 16), c3: B('container', 84, 64, 'soft', null, 16) }, { edges: [['you', 'c1'], ['you', 'c2'], ['you', 'c3']] }),
  S('Production may need many containers on several machines. Orchestration automates deployment, scheduling, scaling, networking and recovery.',
    { you: null, c1: null, c2: null, c3: null, or: B('Container orchestration', 22, 50, 'brand', 'automates the work', 24), o1: P('deployment', 72, 14, 'soft'), o2: P('scheduling', 72, 32, 'soft'), o3: P('scaling', 72, 50, 'soft'), o4: P('networking', 72, 68, 'soft'), o5: P('recovery', 72, 86, 'soft') }, { edges: [['or', 'o1'], ['or', 'o2'], ['or', 'o3'], ['or', 'o4'], ['or', 'o5']] }),
  S("Amazon ECS is AWS's orchestration service. It deploys, manages and scales Docker containers for you.",
    { or: { text: 'Amazon ECS', sub: 'deploy · manage · scale' }, ok: P('AWS container orchestration service', 22, 84, 'ok', '✓') }, { edges: [['or', 'o1'], ['or', 'o2'], ['or', 'o3'], ['or', 'o4'], ['or', 'o5']] }),
 ], m: { h: 640, edges: { 1: [], 2: [] }, def: { you: g(50, 8, 40), c1: g(17, 32, 28), c2: g(50, 32, 28), c3: g(83, 32, 28), or: g(50, 8, 56), o1: g(50, 26), o2: g(50, 34), o3: g(50, 42), o4: g(50, 50), o5: g(50, 58), ok: g(50, 76) } } },
{ id: '06.2', title: 'ECS Architecture', steps: [
  S('A cluster is the logical grouping of resources that run tasks and services. A task definition is the blueprint.',
    { td: B('Task definition', 10, 50, 'soft', 'blueprint', 16), cl: Z('ECS cluster', 62, 50, 72, 88) }),
  S('A task is a running instance of a task definition.',
    { t1: B('Task', 44, 62, 'ok', 'running', 16) }, { edges: [['td', 't1']] }),
  S('A service keeps the desired number of tasks running, replacing any that stop.',
    { sv: B('Service', 62, 24, 'brand', 'desired count: 2', 22), t2: B('Task', 76, 62, 'ok', 'running', 16) }, { edges: [['td', 't1', '', 'dash'], ['sv', 't1'], ['sv', 't2']] }),
  S('Each task runs your container: the application process started from an image.',
    { t1: { sub: 'container: nginx' }, t2: { sub: 'container: nginx' } }, { edges: [['td', 't1', '', 'dash'], ['sv', 't1'], ['sv', 't2']] }),
 ], m: { h: 640, edges: { 2: [['sv', 't1'], ['sv', 't2']], 3: [['sv', 't1'], ['sv', 't2']] }, def: { td: g(50, 6, 50), cl: g(50, 54, 92, 80), sv: g(50, 28, 56), t1: g(26, 62, 40), t2: g(74, 62, 40) } } },
{ id: '06.3', title: 'ECS Task Definitions', steps: [
  S('A task definition describes how the containers should run.',
    { td: B('Task definition', 16, 50, 'brand', 'blueprint', 22) }),
  S('It lists the container image, CPU and memory, port mappings, environment variables, logging and IAM roles.',
    { i1: P('Container image', 66, 12, 'soft'), i2: P('CPU and memory', 66, 28, 'soft'), i3: P('Port mappings', 66, 44, 'soft'), i4: P('Environment variables', 66, 60, 'soft'), i5: P('Logging configuration', 66, 76, 'soft'), i6: P('IAM roles', 66, 92, 'soft') }, { edges: [['td', 'i1'], ['td', 'i2'], ['td', 'i3'], ['td', 'i4'], ['td', 'i5'], ['td', 'i6']] }),
  S('ECS uses the task definition to create and run the containers.',
    { i1: null, i2: null, i3: null, i4: null, i5: null, i6: null, tk: B('Running task', 66, 50, 'ok', 'containers started', 22) }, { edges: [['td', 'tk', 'creates', 'ok']] }),
 ], m: { h: 640, edges: { 1: [] }, def: { td: g(50, 8, 50), i1: g(50, 24), i2: g(50, 32), i3: g(50, 40), i4: g(50, 48), i5: g(50, 56), i6: g(50, 64), tk: g(50, 34, 56) } } },
{ id: '06.4', title: 'AWS Fargate', steps: [
  S('AWS Fargate is a serverless compute engine for containers.',
    { fg: B('AWS Fargate', 50, 22, 'brand', 'serverless compute', 24) }),
  S('With Fargate you run ECS tasks without provisioning or managing EC2 container hosts.',
    { you: B('You', 14, 66, 'plain', 'CPU + memory settings', 20), tk: B('ECS task', 50, 66, 'ok', 'runs on Fargate', 20), ec: B('EC2 hosts', 86, 66, 'dim', 'not needed', 20) }, { edges: [['you', 'tk', 'configure', 'ok'], ['fg', 'tk', 'runs', 'ok']] }),
  S('AWS manages the underlying infrastructure. You configure the container resources and deployment settings.',
    { fg: { sub: 'AWS manages the servers' }, ok: P('You: container resources + deployment settings', 50, 92, 'ok', '✓') }, { edges: [['you', 'tk', 'configure', 'ok'], ['fg', 'tk', 'runs', 'ok']] }),
 ], m: { h: 560, def: { fg: g(50, 8, 56), tk: g(50, 30, 50), you: g(26, 54, 40), ec: g(74, 54, 40), ok: g(50, 78, 0, 0, { text: 'You set resources + deployment' }) } } },
{ id: '06.5', title: 'Deploy a Docker Application Using ECS', steps: [
  S('Build a Docker image and push it to Amazon ECR.',
    { n1: dz(0, 'ok'), n2: dz(1, 'brand') }, { edges: chain(['n1', 'n2']) }),
  S('Create an ECS cluster and a task definition that references the ECR image.',
    { n2: { tone: 'ok' }, n3: dz(2, 'ok'), n4: dz(3, 'brand') }, { edges: chain(['n1', 'n2', 'n3', 'n4'], 'ok') }),
  S('Configure networking and IAM roles, then create the ECS service.',
    { n4: { tone: 'ok' }, n5: dz(4, 'ok'), n6: dz(5, 'brand') }, { edges: chain(['n1', 'n2', 'n3', 'n4', 'n5', 'n6'], 'ok') }),
  S('Verify that the application is running.',
    { n6: { tone: 'ok' }, n7: dz(6, 'ok'), run: P('Application running on ECS', 50, 48, 'ok', '✓') }, { edges: chain(['n1', 'n2', 'n3', 'n4', 'n5', 'n6', 'n7'], 'ok') }),
 ], m: { h: 640, def: { n1: dm(0), n2: dm(1), n3: dm(2), n4: dm(3), n5: dm(4), n6: dm(5), n7: dm(6), run: g(50, 92) } } },
{ id: '06.6', title: 'ECS on EC2 vs Fargate', steps: [
  S('ECS can run tasks on EC2 instances that you manage, or on Fargate where AWS manages the compute.',
    { zl: Z('ECS on EC2', 26, 50, 44, 88), h1: B('EC2 hosts', 26, 28, 'warn', 'you manage them', 34), zr: Z('ECS on Fargate', 74, 50, 44, 88), h2: B('Compute', 74, 28, 'ok', 'AWS manages it', 34) }),
  S('In both cases your tasks run on that capacity.',
    { t1: B('Tasks', 26, 56, 'soft', null, 34), t2: B('Tasks', 74, 56, 'soft', null, 34) }, { edges: [['h1', 't1'], ['h2', 't2']] }),
  S('EC2 gives more control over the host environment, while Fargate reduces infrastructure management.',
    { l: P('more control over hosts', 26, 82, 'soft'), r: P('less infrastructure to manage', 74, 82, 'ok', '✓') }, { edges: [['h1', 't1'], ['h2', 't2']] }),
 ], m: { h: 640, def: { zl: g(26, 50, 46, 92), zr: g(74, 50, 46, 92), h1: g(26, 22, 38), h2: g(74, 22, 38), t1: g(26, 46, 38), t2: g(74, 46, 38), l: g(26, 68, 0, 0, { text: 'more host control' }), r: g(74, 68, 0, 0, { text: 'less to manage' }) } } },
]};
