const { Z, F, B, P, K, S, chain, g } = require('./lib');
const SP = [['Private repositories', 'public only if required'], ['IAM policies', 'control repository access'], ['No credentials in images', 'never bake in secrets'], ['Meaningful tags', 'v1.2.0, not just latest'], ['Image scanning', 'find known vulnerabilities'], ['Lifecycle policies', 'remove outdated images']];
const sx = (i) => B(SP[i][0], [16, 50, 84][i % 3], i < 3 ? 30 : 66, 'soft', SP[i][1], 28);
const sm = (i) => g(i % 2 ? 74 : 26, 12 + 20 * Math.floor(i / 2), 44);
module.exports = { id: '05', title: 'Amazon ECR: Elastic Container Registry', subs: [
{ id: '05.1', title: 'Introduction to Amazon ECR', steps: [
  S('Amazon ECR is a managed container image registry.',
    { img: B('Docker image', 14, 26, 'plain', 'devops-app:v1', 20), ecr: B('Amazon ECR', 50, 26, 'brand', 'managed registry', 22) }, { edges: [['img', 'ecr', 'push', 'ok']] }),
  S('It stores Docker images so EC2 instances, ECS services and other container environments can use them.',
    { c1: B('EC2 instance', 18, 72, 'soft', null, 20), c2: B('ECS service', 50, 72, 'soft', null, 20), c3: B('Other container envs', 82, 72, 'soft', null, 22) }, { edges: [['img', 'ecr', 'push', 'ok'], ['ecr', 'c1', 'pull'], ['ecr', 'c2', 'pull'], ['ecr', 'c3', 'pull']] }),
 ], m: { h: 600, def: { img: g(50, 8, 50), ecr: g(50, 26, 56), c1: g(17, 52, 30), c2: g(50, 52, 30), c3: g(83, 52, 30) } } },
{ id: '05.2', title: 'ECR Repositories: Create and List', steps: [
  S('An ECR repository stores the images of one application, for example separate repositories for a frontend and a backend.',
    { z: Z('Amazon ECR', 50, 40, 76, 66), r1: B('frontend', 30, 32, 'soft', 'repository', 24), r2: B('backend', 68, 32, 'soft', 'repository', 24) }),
  S('Create a repository with the CLI: aws ecr create-repository.',
    { r3: B('devops-app', 50, 56, 'ok', 'new · private', 24) }, { term: ['$ aws ecr create-repository \\', '  --repository-name devops-app \\', '  --region ap-south-1'] }),
  S('describe-repositories lists the repositories in a Region.',
    { p: K('describe-repositories', ['frontend', 'backend', 'devops-app'], 50, 86, 40) }, { term: ['$ aws ecr describe-repositories --region ap-south-1'] }),
 ], m: { h: 640, def: { z: g(50, 30, 92, 56), r1: g(26, 22, 40), r2: g(74, 22, 40), r3: g(50, 42, 50), p: g(50, 76, 94) } } },
{ id: '05.3', title: 'Authenticate Docker with ECR', steps: [
  S('Before pushing or pulling, Docker needs a temporary login token for the registry. The AWS CLI creates it.',
    { cli: B('AWS CLI', 14, 40, 'brand', 'get-login-password', 22), dk: B('Docker', 50, 40, 'soft', 'docker login', 20) }, { edges: [['cli', 'dk', 'token', 'ok']], term: ['$ aws ecr get-login-password --region ap-south-1 | \\', '  docker login --username AWS --password-stdin \\', '  ACCOUNT_ID.dkr.ecr.ap-south-1.amazonaws.com'] }),
  S('docker login sends the token to the ECR registry of your account.',
    { ecr: B('ECR registry', 86, 40, 'soft', 'ACCOUNT_ID.dkr.ecr…', 22) }, { edges: [['cli', 'dk', 'token', 'ok'], ['dk', 'ecr', 'login', 'ok']] }),
  S('Replace ACCOUNT_ID with your own AWS account ID. After Login Succeeded, push and pull work.',
    { dk: { tone: 'ok' }, ecr: { tone: 'ok', sub: 'Login Succeeded' }, w: P('Replace ACCOUNT_ID with your AWS account ID', 50, 80, 'warn', '!') }, { edges: [['cli', 'dk', 'token', 'ok'], ['dk', 'ecr', 'login', 'ok']], term: ['+Login Succeeded'] }),
 ], m: { h: 560, def: { cli: g(50, 8, 54), dk: g(50, 30, 50), ecr: g(50, 52, 56), w: g(50, 74, 0, 0, { text: 'Replace ACCOUNT_ID first' }) } } },
{ id: '05.4', title: 'Tag Docker Images for ECR', steps: [
  S('First build the image locally.',
    { loc: B('devops-app:v1', 14, 28, 'soft', 'local image', 22) }, { term: ['$ docker build -t devops-app:v1 .'] }),
  S('Tag it with the full ECR repository address so Docker knows where to store it.',
    { tg: B('ECR-tagged image', 50, 28, 'brand', 'devops-app:v1', 22), p: K('repository URI', ['ACCOUNT_ID.dkr.ecr.', 'ap-south-1.amazonaws.com/', 'devops-app:v1'], 50, 74, 40) }, { edges: [['loc', 'tg', 'docker tag', 'ok']], term: ['$ docker tag devops-app:v1 \\', '  ACCOUNT_ID.dkr.ecr.ap-south-1.amazonaws.com/devops-app:v1'] }),
  S('The repository URI identifies where the image will be stored.',
    { tg: { tone: 'ok' }, p: { lines: [['ACCOUNT_ID.dkr.ecr.', 'hl'], ['ap-south-1.amazonaws.com/', 'hl'], ['devops-app:v1', 'hl']] } }, { edges: [['loc', 'tg', 'docker tag', 'ok']] }),
 ], m: { h: 560, def: { loc: g(50, 8, 50), tg: g(50, 30, 56), p: g(50, 62, 94) } } },
{ id: '05.5', title: 'Push Docker Images to ECR', steps: [
  S('The tagged image is on your machine, and the ECR repository is still empty.',
    { tg: B('devops-app:v1', 14, 50, 'brand', 'local, tagged', 22), ecr: B('ECR · devops-app', 72, 50, 'soft', 'repository · empty', 24) }),
  S('docker push uploads the image layers to the repository.',
    {}, { edges: [['tg', 'ecr', 'push', 'dash']], term: ['$ docker push \\', '  ACCOUNT_ID.dkr.ecr.ap-south-1.amazonaws.com/devops-app:v1'] }),
  S('Afterwards the image appears in the ECR repository.',
    { ecr: { tone: 'ok', sub: 'v1 stored' }, p: K('ECR · devops-app', ['IMAGE TAG   STATUS', 'v1          stored'], 50, 84, 38) }, { edges: [['tg', 'ecr', 'push', 'ok']] }),
 ], m: { h: 520, def: { tg: g(50, 8, 50), ecr: g(50, 32, 56), p: g(50, 62, 94) } } },
{ id: '05.6', title: 'Pull Docker Images from ECR', steps: [
  S('To use an image on another machine, authenticate Docker with ECR first.',
    { ecr: B('ECR · devops-app', 14, 50, 'brand', 'v1', 22), host: B('EC2 instance', 50, 50, 'soft', 'Docker installed', 22) }, { term: ['$ aws ecr get-login-password … | docker login …', '+Login Succeeded'] }),
  S('docker pull downloads the image from the repository.',
    { host: { sub: 'image downloaded' } }, { edges: [['ecr', 'host', 'docker pull', 'ok']], term: ['$ docker pull \\', '  ACCOUNT_ID.dkr.ecr.ap-south-1.amazonaws.com/devops-app:v1'] }),
  S('The downloaded image can then be used to start a container.',
    { ct: B('devops-app', 86, 50, 'ok', 'container', 20) }, { edges: [['ecr', 'host', 'docker pull', 'ok'], ['host', 'ct', 'docker run', 'ok']] }),
 ], m: { h: 560, def: { ecr: g(50, 8, 56), host: g(50, 30, 56), ct: g(50, 54, 50) } } },
{ id: '05.7', title: 'ECR Security and Image Management', steps: [
  S('Keep repositories private, control access with IAM policies, and never embed credentials in images.',
    { b1: sx(0), b2: sx(1), b3: sx(2) }),
  S('Use meaningful tags, scan images where appropriate, and remove outdated images with lifecycle policies.',
    { b4: sx(3), b5: sx(4), b6: sx(5) }),
  S('Together these keep your registry secure and tidy.',
    { b1: { tone: 'ok' }, b2: { tone: 'ok' }, b3: { tone: 'ok' }, b4: { tone: 'ok' }, b5: { tone: 'ok' }, b6: { tone: 'ok' } }),
 ], m: { h: 640, def: { b1: sm(0), b2: sm(1), b3: sm(2), b4: sm(3), b5: sm(4), b6: sm(5) } } },
]};
