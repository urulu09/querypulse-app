// Scripted terminal scenarios. Each step lists regexes that complete it and the
// output to print. `out` / file contents may be functions of { step, lang, cmd }.
// `solution` is used by the test script to prove each scenario is completable.

const SUDO = '(?:sudo )?';
const r = (src) => new RegExp('^' + SUDO + src + '$');

const DF = (pct, used, avail) =>
  `Filesystem      Size  Used Avail Use% Mounted on\n/dev/root        20G  ${used}  ${avail}  ${pct} /\ntmpfs           2.0G     0  2.0G   0% /dev/shm\n/dev/sda15      105M  6.1M   99M   6% /boot/efi`;

const PS = (miner) =>
  `USER       PID %CPU %MEM COMMAND\n` +
  (miner ? `www-data  4242 99.1  3.2 python3 /tmp/.cache/miner.py --threads 8\n` : '') +
  `postgres   912  2.3  8.1 postgres: writer process\nroot       801  0.7  1.9 /usr/bin/node /srv/api/server.js\nroot         1  0.0  0.3 /sbin/init`;

const NGINX_CONF = (fixed) =>
  `server {\n    server_name querypulse.local;\n    listen 80${fixed ? ';' : ''}\n    root /var/www/html;\n    location / {\n        try_files $uri $uri/ =404;\n    }\n}`;

const SERVICE_API = (fixed) =>
  `ID:             w8k2p1x9c3d4\nName:           api\nService Mode:   Replicated\n Replicas:      2\nContainerSpec:\n Image:         querypulse/api:2.3\n Env:           NODE_ENV=production DB_HOST=db${fixed ? '' : ' DB_PASSWORD=s3cr3t-Pa55'}` +
  (fixed ? '\nSecrets:\n Target:        db_password\n  Source:       db_password' : '');

const DB_INSPECT = (fixed, lang) =>
  `[\n  {\n    "Name": "/db",\n    "Config": { "Image": "postgres:16" },\n    "Mounts": ${
    fixed
      ? '[\n      {\n        "Type": "volume",\n        "Name": "pgdata",\n        "Destination": "/var/lib/postgresql/data"\n      }\n    ]'
      : '[]'
  }\n  }\n]` +
  (fixed
    ? ''
    : lang === 'es'
      ? '\n(Mounts vacío: los datos viven dentro del contenedor y se borran con él)'
      : '\n(Empty Mounts: the data lives inside the container and is deleted with it)');

const VOLUME_INSPECT =
  '[\n  {\n    "Driver": "local",\n    "Mountpoint": "/var/lib/docker/volumes/pgdata/_data",\n    "Name": "pgdata",\n    "Scope": "local"\n  }\n]';

const GIT_LOG = (fixed) =>
  (fixed
    ? 'b5f8a21 (HEAD -> main) Payments: retry on timeout\n9d02c7e Payments: add /pay endpoint\n63aa4f0 Payments: add Stripe client\n4e1d2c9 Update README'
    : '4e1d2c9 (HEAD -> main) Update README') + '\na77f0b1 Add healthcheck endpoint\n19c3e5d Initial commit';

const GIT_REFLOG = (fixed) =>
  (fixed ? 'b5f8a21 (HEAD -> main) HEAD@{0}: reset: moving to b5f8a21\n' : '') +
  [
    `4e1d2c9${fixed ? '' : ' (HEAD -> main)'} HEAD@{0}: reset: moving to HEAD~3`,
    'b5f8a21 HEAD@{1}: commit: Payments: retry on timeout',
    '9d02c7e HEAD@{2}: commit: Payments: add /pay endpoint',
    '63aa4f0 HEAD@{3}: commit: Payments: add Stripe client',
    '4e1d2c9 HEAD@{4}: commit: Update README',
  ]
    .map((l, i) => (fixed ? l.replace(/HEAD@\{(\d)\}/, (_, n) => `HEAD@{${+n + 1}}`) : l))
    .join('\n');

export const SCENARIOS = [
  {
    id: 'disk-full',
    host: 'web-01',
    title: { es: 'Disco lleno', en: 'Disk full' },
    intro: {
      es: 'Alerta a las 3:00: la web devuelve errores 500 y la app no puede escribir. Sospechas que el disco está lleno.',
      en: '3 AM alert: the site returns 500 errors and the app cannot write. You suspect the disk is full.',
    },
    files: {
      '/var/log/app.log': '[2026-11-29 02:59:58] ERROR write failed: No space left on device\n…(18 GB más / 18 GB more)…',
      '/var/log/syslog': 'Nov 29 03:00:01 web-01 CRON[2211]: (root) CMD (logrotate)',
      '/var/log/nginx/access.log': '10.0.0.4 - - [29/Nov/2026:03:00:02] "GET / HTTP/1.1" 500 182',
      '/etc/hostname': 'web-01',
    },
    steps: [
      {
        goal: { es: 'Comprueba el uso del disco en formato legible.', en: 'Check disk usage in human-readable form.' },
        hint: { es: 'df -h', en: 'df -h' },
        accept: [r('df( -h| -hT| -Th)?( /)?')],
        out: DF('98%', '19G', '412M'),
      },
      {
        goal: { es: 'Averigua qué ocupa tanto dentro de /var/log.', en: 'Find out what is taking up space inside /var/log.' },
        hint: { es: 'du -sh /var/log/*', en: 'du -sh /var/log/*' },
        accept: [r('du (-[a-z]+ )*/var/log(/\\*?)?( \\| sort.*)?'), r('ls -[a-zA-Z]*l[a-zA-Z]* /var/log/?')],
        out: (c) =>
          `${c.step >= 3 ? '0' : '18G'}\t/var/log/app.log\n24M\t/var/log/nginx\n1.1M\t/var/log/syslog`,
      },
      {
        goal: {
          es: 'Vacía app.log SIN borrarlo: la app lo tiene abierto y con rm no se liberaría el espacio.',
          en: 'Empty app.log WITHOUT deleting it: the app holds it open, so rm would not free the space.',
        },
        hint: { es: 'truncate -s 0 /var/log/app.log', en: 'truncate -s 0 /var/log/app.log' },
        accept: [
          r('truncate -s ?0 (/var/log/)?app\\.log'),
          r(':? ?> ?(/var/log/)?app\\.log'),
          r('cat /dev/null > ?(/var/log/)?app\\.log'),
          r('echo (-n )?(""|\'\')? ?> ?(/var/log/)?app\\.log'),
        ],
        out: '',
      },
      {
        goal: { es: 'Verifica que se ha liberado espacio.', en: 'Verify that space has been freed.' },
        hint: { es: 'df -h otra vez', en: 'df -h again' },
        accept: [r('df( -h| -hT| -Th)?( /)?')],
        out: DF('8%', '1.5G', '18G'),
      },
    ],
    commands: [
      {
        re: new RegExp('^' + SUDO + 'rm (-[a-z]+ )*(/var/log/)?app\\.log$'),
        out: {
          es: '(simulado) Cuidado: la app tiene app.log abierto. Si lo borras con rm, el espacio NO se libera\nhasta reiniciar el proceso. Mejor vacíalo: truncate -s 0 /var/log/app.log',
          en: '(simulated) Careful: the app has app.log open. Deleting it with rm does NOT free the space\nuntil the process restarts. Empty it instead: truncate -s 0 /var/log/app.log',
        },
      },
    ],
    solution: ['df -h', 'du -sh /var/log/*', 'truncate -s 0 /var/log/app.log', 'df -h'],
  },

  {
    id: 'cpu-hog',
    host: 'api-01',
    title: { es: 'CPU al 100%', en: 'CPU at 100%' },
    intro: {
      es: 'La API va lentísima y la carga del servidor está por las nubes. Algo se está comiendo la CPU.',
      en: 'The API is painfully slow and server load is through the roof. Something is eating the CPU.',
    },
    files: { '/tmp/.cache/miner.py': '# ??? nadie sabe quién puso esto / nobody knows who put this here' },
    steps: [
      {
        goal: { es: 'Encuentra el proceso que más CPU consume.', en: 'Find the process using the most CPU.' },
        hint: { es: 'ps aux --sort=-%cpu   (o top)', en: 'ps aux --sort=-%cpu   (or top)' },
        accept: [r('(top|htop)( -\\S+)*'), r('ps( \\S+)*')],
        out: (c) => PS(c.step < 2),
      },
      {
        goal: { es: 'Termina ese proceso usando su PID.', en: 'Kill that process using its PID.' },
        hint: { es: 'kill 4242   (si se resiste: kill -9 4242)', en: 'kill 4242   (if it resists: kill -9 4242)' },
        accept: [r('kill( -(9|15|KILL|TERM|SIGKILL|SIGTERM)| -s \\w+)? 4242'), r('pkill( -9)? -f miner(\\.py)?')],
        out: '',
      },
      {
        goal: { es: 'Comprueba que ha desaparecido.', en: 'Check that it is gone.' },
        hint: { es: 'ps aux --sort=-%cpu', en: 'ps aux --sort=-%cpu' },
        accept: [r('(top|htop)( -\\S+)*'), r('ps( \\S+)*'), r('pgrep( -\\S+)* \\S+')],
        out: PS(false),
      },
    ],
    commands: [
      {
        re: /^(sudo )?uptime$/,
        out: (c) => ` 03:12:44 up 41 days,  2:03,  1 user,  load average: ${c.step >= 2 ? '0.41, 2.10, 5.87' : '7.92, 7.85, 7.60'}`,
      },
      {
        re: /^(sudo )?kill( -\S+)* \d+$/,
        out: {
          es: '(simulado) Ese PID no es el culpable: matarlo tiraría un servicio sano. Revisa la columna %CPU.',
          en: '(simulated) That PID is not the culprit: killing it would take down a healthy service. Check the %CPU column.',
        },
      },
      { re: /^(sudo )?pgrep( -\S+)* \S+$/, out: '4242' },
    ],
    solution: ['ps aux --sort=-%cpu', 'kill -9 4242', 'ps aux'],
  },

  {
    id: 'nginx-down',
    host: 'web-02',
    title: { es: 'Nginx caído', en: 'Nginx is down' },
    intro: {
      es: 'Un compañero editó la configuración de nginx antes de irse. Ahora la web no carga.',
      en: 'A teammate edited the nginx config before leaving. Now the site does not load.',
    },
    files: {
      '/etc/nginx/sites-enabled/default': (c) => NGINX_CONF(c.step >= 3),
      '/etc/nginx/nginx.conf': 'user www-data;\nworker_processes auto;\ninclude /etc/nginx/sites-enabled/*;',
    },
    steps: [
      {
        goal: { es: 'Mira el estado del servicio nginx.', en: 'Check the status of the nginx service.' },
        hint: { es: 'systemctl status nginx', en: 'systemctl status nginx' },
        accept: [r('systemctl status nginx(\\.service)?'), r('service nginx status')],
        out: (c) =>
          c.step >= 4
            ? '● nginx.service - A high performance web server\n     Active: active (running) since Sun 2026-11-29 03:20:11 UTC'
            : '● nginx.service - A high performance web server\n     Active: failed (Result: exit-code) since Sun 2026-11-29 02:41:07 UTC\n    Process: 1882 ExecStartPre=/usr/sbin/nginx -t (code=exited, status=1/FAILURE)',
      },
      {
        goal: { es: 'Valida la configuración para ver el error exacto.', en: 'Test the configuration to see the exact error.' },
        hint: { es: 'nginx -t', en: 'nginx -t' },
        accept: [r('nginx -t')],
        out: (c) =>
          c.step >= 3
            ? 'nginx: the configuration file /etc/nginx/nginx.conf syntax is ok\nnginx: configuration file /etc/nginx/nginx.conf test is successful'
            : 'nginx: [emerg] directive "listen" is not terminated by ";" in /etc/nginx/sites-enabled/default:3\nnginx: configuration file /etc/nginx/nginx.conf test failed',
      },
      {
        goal: {
          es: 'Corrige la línea 3 de /etc/nginx/sites-enabled/default (falta un ;).',
          en: 'Fix line 3 of /etc/nginx/sites-enabled/default (a ; is missing).',
        },
        hint: {
          es: "sed -i 's/listen 80$/listen 80;/' /etc/nginx/sites-enabled/default   (o nano <archivo>)",
          en: "sed -i 's/listen 80$/listen 80;/' /etc/nginx/sites-enabled/default   (or nano <file>)",
        },
        accept: [r('(nano|vim?) /etc/nginx/sites-enabled/default'), r('sed -i .*;.* /etc/nginx/sites-enabled/default')],
        out: (c) =>
          /^(sudo )?sed/.test(c.cmd)
            ? ''
            : {
                es: '(editor simulado) línea 3: «listen 80» → «listen 80;»  · guardado',
                en: '(simulated editor) line 3: "listen 80" → "listen 80;"  · saved',
              },
      },
      {
        goal: { es: 'Reinicia nginx.', en: 'Restart nginx.' },
        hint: { es: 'systemctl restart nginx', en: 'systemctl restart nginx' },
        accept: [r('systemctl (restart|start|reload) nginx(\\.service)?'), r('service nginx (restart|start|reload)')],
        out: '',
      },
      {
        goal: { es: 'Comprueba que la web responde.', en: 'Check that the site responds.' },
        hint: { es: 'curl -I localhost', en: 'curl -I localhost' },
        accept: [r('curl( -\\S+)* (https?://)?(localhost|127\\.0\\.0\\.1)(:80)?/?')],
        out: 'HTTP/1.1 200 OK\nServer: nginx/1.24.0\nContent-Type: text/html\nContent-Length: 612',
      },
    ],
    commands: [
      {
        re: /^(sudo )?(systemctl (restart|start|reload) nginx(\.service)?|service nginx (restart|start|reload))$/,
        out: 'Job for nginx.service failed because the control process exited with error code.\nSee "systemctl status nginx.service" and "journalctl -xeu nginx.service" for details.',
      },
      {
        re: /^(sudo )?journalctl( -\S+)*( -u)? nginx(\.service)?( -\S+)*$/,
        out: 'Nov 29 02:41:07 web-02 nginx[1882]: nginx: [emerg] directive "listen" is not terminated by ";" in /etc/nginx/sites-enabled/default:3',
      },
      {
        re: /^(sudo )?curl( -\S+)* (https?:\/\/)?(localhost|127\.0\.0\.1)/,
        out: 'curl: (7) Failed to connect to localhost port 80 after 0 ms: Connection refused',
      },
    ],
    solution: [
      'systemctl status nginx',
      'nginx -t',
      "sudo sed -i 's/listen 80$/listen 80;/' /etc/nginx/sites-enabled/default",
      'sudo systemctl restart nginx',
      'curl -I localhost',
    ],
  },

  {
    id: 'permissions',
    host: 'ci-runner',
    user: 'deploy',
    cwd: '/home/deploy/app',
    title: { es: 'Permission denied', en: 'Permission denied' },
    intro: {
      es: 'El pipeline de CI falla al lanzar el script de despliegue. Vamos a ver por qué.',
      en: 'The CI pipeline fails when it launches the deploy script. Let us find out why.',
    },
    files: {
      '/home/deploy/app/deploy.sh': '#!/usr/bin/env bash\nset -euo pipefail\necho "Building image..."\ndocker build -t querypulse/api .\necho "Done"',
      '/home/deploy/app/Dockerfile': 'FROM node:22-alpine\nCOPY . /app\nCMD ["node", "/app/server.js"]',
      '/home/deploy/app/server.js': 'require("http").createServer((q, s) => s.end("ok")).listen(8080);',
    },
    steps: [
      {
        goal: { es: 'Ejecuta el script: ./deploy.sh', en: 'Run the script: ./deploy.sh' },
        hint: { es: './deploy.sh', en: './deploy.sh' },
        accept: [/^\.\/deploy\.sh$/],
        out: 'bash: ./deploy.sh: Permission denied',
      },
      {
        goal: { es: 'Mira los permisos de los archivos.', en: 'Look at the file permissions.' },
        hint: { es: 'ls -l', en: 'ls -l' },
        accept: [/^ls -[a-zA-Z]*l[a-zA-Z]*( \S+)?$/],
        out: (c) =>
          `total 12\n-rw-r--r-- 1 deploy deploy   77 Nov 29 03:30 Dockerfile\n${c.step >= 3 ? '-rwxr-xr-x' : '-rw-r--r--'} 1 deploy deploy  121 Nov 29 03:30 deploy.sh\n-rw-r--r-- 1 deploy deploy   69 Nov 29 03:30 server.js`,
      },
      {
        goal: { es: 'Dale permiso de ejecución a deploy.sh.', en: 'Give deploy.sh execute permission.' },
        hint: { es: 'chmod +x deploy.sh', en: 'chmod +x deploy.sh' },
        accept: [r('chmod ([ua]?\\+x|[0-7]?[57][0-7][0-7]) (\\./)?deploy\\.sh')],
        out: '',
      },
      {
        goal: { es: 'Vuelve a ejecutarlo.', en: 'Run it again.' },
        hint: { es: './deploy.sh', en: './deploy.sh' },
        accept: [/^\.\/deploy\.sh$/],
        out: 'Building image...\n[+] Building 8.4s (7/7) FINISHED\n => => naming to docker.io/querypulse/api\nDone',
      },
    ],
    commands: [
      {
        re: /^(sudo )?(ba)?sh (\.\/)?deploy\.sh$/,
        out: {
          es: '(simulado) Así funcionaría, pero el pipeline ejecuta ./deploy.sh directamente. Arregla los permisos.',
          en: '(simulated) That would work, but the pipeline runs ./deploy.sh directly. Fix the permissions.',
        },
      },
      {
        re: /^(sudo )?chmod 777 /,
        out: {
          es: '(simulado) 777 da escritura a cualquiera: mala práctica. Prueba chmod +x o 755.',
          en: '(simulated) 777 lets anyone write: bad practice. Try chmod +x or 755.',
        },
      },
    ],
    solution: ['./deploy.sh', 'ls -l', 'chmod +x deploy.sh', './deploy.sh'],
  },

  {
    id: 'docker-port',
    host: 'app-03',
    title: { es: 'Contenedor que no arranca', en: 'Container will not start' },
    intro: {
      es: 'El contenedor «api» se cayó tras un reinicio y no vuelve. Investiga con Docker.',
      en: 'The "api" container died after a restart and will not come back. Investigate with Docker.',
    },
    files: { '/root/old-api.js': 'require("http").createServer(() => {}).listen(8080);' },
    steps: [
      {
        goal: { es: 'Lista TODOS los contenedores, también los parados.', en: 'List ALL containers, including stopped ones.' },
        hint: { es: 'docker ps -a', en: 'docker ps -a' },
        accept: [r('docker (ps|container ls) (-a|--all)')],
        out: (c) =>
          `CONTAINER ID   IMAGE                  STATUS                      PORTS                    NAMES\n3f9c1a2b7d4e   querypulse/api:2.3     ${c.step >= 5 ? 'Up 4 seconds               0.0.0.0:8080->8080/tcp' : 'Exited (1) 6 minutes ago                            '}   api\n8b21e0c4f9aa   redis:7                Up 2 hours                  6379/tcp                 cache`,
      },
      {
        goal: { es: 'Lee los logs del contenedor api.', en: 'Read the logs of the api container.' },
        hint: { es: 'docker logs api', en: 'docker logs api' },
        accept: [r('docker (container )?logs( -\\S+| --tail \\d+)* api')],
        out: 'Server starting on :8080\nError: listen EADDRINUSE: address already in use :::8080\n    at Server.setupListenHandle [as _listen2] (node:net:1908:16)',
      },
      {
        goal: { es: 'Averigua qué proceso ocupa el puerto 8080.', en: 'Find out which process holds port 8080.' },
        hint: { es: 'lsof -i :8080   (o ss -ltnp)', en: 'lsof -i :8080   (or ss -ltnp)' },
        accept: [r('lsof( -\\S+)* -i ?(tcp)?:8080'), r('ss -[a-z]+( .*)?'), r('netstat -[a-z]+( .*)?')],
        out: 'COMMAND PID USER   FD   TYPE DEVICE SIZE/OFF NODE NAME\nnode    777 root   21u  IPv6  31337      0t0  TCP *:8080 (LISTEN)',
      },
      {
        goal: { es: 'Libera el puerto terminando ese proceso viejo.', en: 'Free the port by killing that old process.' },
        hint: { es: 'kill 777', en: 'kill 777' },
        accept: [r('kill( -(9|15|KILL|TERM)| -s \\w+)? 777'), r('fuser -k 8080/tcp')],
        out: '',
      },
      {
        goal: { es: 'Arranca de nuevo el contenedor api.', en: 'Start the api container again.' },
        hint: { es: 'docker start api', en: 'docker start api' },
        accept: [r('docker (container )?(start|restart) api')],
        out: 'api',
      },
    ],
    commands: [
      {
        re: /^(sudo )?docker (ps|container ls)$/,
        out: (c) =>
          'CONTAINER ID   IMAGE                STATUS         PORTS                    NAMES\n' +
          (c.step >= 5 ? '3f9c1a2b7d4e   querypulse/api:2.3   Up 4 seconds   0.0.0.0:8080->8080/tcp   api\n' : '') +
          '8b21e0c4f9aa   redis:7              Up 2 hours     6379/tcp                 cache',
      },
      {
        re: /^(sudo )?docker (container )?(start|restart) api$/,
        out: 'Error response from daemon: driver failed programming external connectivity on endpoint api:\nBind for 0.0.0.0:8080 failed: port is already allocated',
      },
    ],
    solution: ['docker ps -a', 'docker logs api', 'lsof -i :8080', 'kill 777', 'docker start api'],
  },

  {
    id: 'docker-secret',
    host: 'swarm-01',
    title: { es: 'Contraseña en variables de entorno', en: 'Password in environment variables' },
    intro: {
      es: 'Auditoría de seguridad: la contraseña de la base de datos del servicio «api» está en una variable de entorno, visible para cualquiera que haga docker inspect. Muévela a un Docker secret.',
      en: 'Security audit: the database password of the "api" service sits in an environment variable, visible to anyone who runs docker inspect. Move it into a Docker secret.',
    },
    files: { '/root/db_password.txt': 's3cr3t-Pa55' },
    steps: [
      {
        goal: { es: 'Inspecciona el servicio api y mira sus variables de entorno.', en: 'Inspect the api service and look at its environment variables.' },
        hint: { es: 'docker service inspect --pretty api', en: 'docker service inspect --pretty api' },
        accept: [r('docker service inspect( --pretty)? api')],
        out: (c) => SERVICE_API(c.step >= 3),
      },
      {
        goal: { es: 'Crea un secret llamado db_password a partir de /root/db_password.txt.', en: 'Create a secret called db_password from /root/db_password.txt.' },
        hint: { es: 'docker secret create db_password /root/db_password.txt', en: 'docker secret create db_password /root/db_password.txt' },
        accept: [
          r('docker secret create db_password (/root/)?db_password\\.txt'),
          r('(cat (/root/)?db_password\\.txt|printf \\S+|echo (-n )?\\S+) \\| docker secret create db_password -'),
        ],
        out: 'k3x9w2q8v1m7c5r0t4y6u2i8o',
      },
      {
        goal: { es: 'Actualiza el servicio: añade el secret y quita la variable DB_PASSWORD.', en: 'Update the service: add the secret and remove the DB_PASSWORD variable.' },
        hint: {
          es: 'docker service update --secret-add db_password --env-rm DB_PASSWORD api',
          en: 'docker service update --secret-add db_password --env-rm DB_PASSWORD api',
        },
        accept: [r('docker service update (?=.*--secret-add (source=)?db_password\\b)(?=.*--env-rm DB_PASSWORD\\b).* api')],
        out: {
          es: 'api\noverall progress: 2 out of 2 tasks\n1/2: running   [==================================================>]\n2/2: running   [==================================================>]\nverify: Service converged\n\n(simulado) La app ahora lee la contraseña del archivo /run/secrets/db_password.',
          en: 'api\noverall progress: 2 out of 2 tasks\n1/2: running   [==================================================>]\n2/2: running   [==================================================>]\nverify: Service converged\n\n(simulated) The app now reads the password from the file /run/secrets/db_password.',
        },
      },
      {
        goal: { es: 'Verifica: la contraseña ya no aparece en Env y el secret está montado.', en: 'Verify: the password is gone from Env and the secret is mounted.' },
        hint: { es: 'docker service inspect --pretty api', en: 'docker service inspect --pretty api' },
        accept: [r('docker service inspect( --pretty)? api')],
        out: SERVICE_API(true),
      },
    ],
    commands: [
      {
        re: /^(sudo )?docker service update .*--secret-add .* api$/,
        out: (c) =>
          c.step < 2
            ? 'Error response from daemon: secret not found: db_password'
            : {
                es: '(simulado) El secret se añadiría, pero DB_PASSWORD seguiría visible en Env.\nQuítala en el mismo comando con --env-rm DB_PASSWORD.',
                en: '(simulated) The secret would be added, but DB_PASSWORD would still be visible in Env.\nRemove it in the same command with --env-rm DB_PASSWORD.',
              }[c.lang] ?? '',
      },
      {
        re: /^(sudo )?docker secret (ls|list)$/,
        out: (c) =>
          'ID                          NAME          CREATED' +
          (c.step >= 2 ? '\nk3x9w2q8v1m7c5r0t4y6u2i8o   db_password   About a minute ago' : ''),
      },
      {
        re: /^(sudo )?docker service (ls|list)$/,
        out: 'ID             NAME   MODE         REPLICAS   IMAGE\nw8k2p1x9c3d4   api    replicated   2/2        querypulse/api:2.3',
      },
    ],
    solution: [
      'docker service inspect --pretty api',
      'docker secret create db_password /root/db_password.txt',
      'docker service update --secret-add db_password --env-rm DB_PASSWORD api',
      'docker service inspect --pretty api',
    ],
  },

  {
    id: 'docker-volume',
    host: 'staging-01',
    title: { es: 'Base de datos que pierde los datos', en: 'Database that loses its data' },
    intro: {
      es: 'En staging, Postgres pierde todos los datos cada vez que se recrea el contenedor «db». Descubre por qué y arréglalo con un volumen.',
      en: 'On staging, Postgres loses all its data every time the "db" container is recreated. Find out why and fix it with a volume.',
    },
    steps: [
      {
        goal: { es: 'Inspecciona el contenedor db y mira sus Mounts.', en: 'Inspect the db container and look at its Mounts.' },
        hint: { es: 'docker inspect db', en: 'docker inspect db' },
        accept: [r('docker (container )?inspect( .*)? db')],
        out: (c) => DB_INSPECT(c.step >= 4, c.lang),
      },
      {
        goal: { es: 'Crea un volumen con nombre: pgdata.', en: 'Create a named volume: pgdata.' },
        hint: { es: 'docker volume create pgdata', en: 'docker volume create pgdata' },
        accept: [r('docker volume create pgdata')],
        out: 'pgdata',
      },
      {
        goal: {
          es: 'Elimina el contenedor actual (es staging: sus datos ya se perdían en cada deploy).',
          en: 'Remove the current container (it is staging: its data was lost on every deploy anyway).',
        },
        hint: { es: 'docker rm -f db', en: 'docker rm -f db' },
        accept: [r('docker (container )?rm (-f|--force) db'), r('docker stop db && docker rm db')],
        out: 'db',
      },
      {
        goal: {
          es: 'Arranca db de nuevo montando pgdata en /var/lib/postgresql/data.',
          en: 'Start db again with pgdata mounted at /var/lib/postgresql/data.',
        },
        hint: {
          es: 'docker run -d --name db -v pgdata:/var/lib/postgresql/data postgres:16',
          en: 'docker run -d --name db -v pgdata:/var/lib/postgresql/data postgres:16',
        },
        accept: [
          r(
            'docker (container )?run (?=.*--name[ =]db )(?=.*((-v|--volume)[ =]pgdata:/var/lib/postgresql/data(/| |$)|--mount (type=volume,)?(source|src)=pgdata,(target|dst|destination)=/var/lib/postgresql/data))(?=.*postgres(:\\S+)?$).*',
          ),
        ],
        out: 'e41b7c9d02f3a8b6c5d4e3f2a1b0c9d8e7f6a5b4c3d2e1f0a9b8c7d6e5f4a3b2',
      },
      {
        goal: { es: 'Verifica que db usa ahora el volumen pgdata.', en: 'Verify that db now uses the pgdata volume.' },
        hint: { es: 'docker inspect db', en: 'docker inspect db' },
        accept: [r('docker (container )?inspect( .*)? db'), r('docker volume inspect pgdata')],
        out: (c) => (c.cmd.includes('volume') ? VOLUME_INSPECT : DB_INSPECT(true, c.lang)),
      },
    ],
    commands: [
      {
        re: /^(sudo )?docker (container )?run .*--name[ =]db\b.*$/,
        out: (c) =>
          c.step < 3
            ? 'docker: Error response from daemon: Conflict. The container name "/db" is already in use by container "a3f9c2e1b7d4".\nYou have to remove (or rename) that container to be able to reuse that name.'
            : {
                es: '(simulado) Sin -v pgdata:/var/lib/postgresql/data los datos volverían a vivir dentro del contenedor.',
                en: '(simulated) Without -v pgdata:/var/lib/postgresql/data the data would live inside the container again.',
              }[c.lang] ?? '',
      },
      {
        re: /^(sudo )?docker (container )?rm db$/,
        out: 'Error response from daemon: You cannot remove a running container a3f9c2e1b7d4. Stop the container before attempting removal or force remove',
      },
      {
        re: /^(sudo )?docker stop db$/,
        out: {
          es: 'db\n(simulado) Para este paso, elimínalo en un solo comando: docker rm -f db',
          en: 'db\n(simulated) For this step, remove it in one command: docker rm -f db',
        },
      },
      { re: /^(sudo )?docker volume (ls|list)$/, out: (c) => 'DRIVER    VOLUME NAME' + (c.step >= 2 ? '\nlocal     pgdata' : '') },
      { re: /^(sudo )?docker volume inspect pgdata$/, out: (c) => (c.step >= 2 ? VOLUME_INSPECT : 'Error: No such volume: pgdata') },
      {
        re: /^(sudo )?docker (ps|container ls)( -a| --all)?$/,
        out: (c) =>
          'CONTAINER ID   IMAGE         STATUS          NAMES\n' +
          (c.step === 3 ? '' : `${c.step >= 4 ? 'e41b7c9d02f3   postgres:16   Up 5 seconds    ' : 'a3f9c2e1b7d4   postgres:16   Up 3 hours      '}db`),
      },
    ],
    solution: [
      'docker inspect db',
      'docker volume create pgdata',
      'docker rm -f db',
      'docker run -d --name db -v pgdata:/var/lib/postgresql/data postgres:16',
      'docker inspect db',
    ],
  },

  {
    id: 'git-reflog',
    host: 'laptop',
    user: 'dev',
    cwd: '/root/api',
    title: { es: 'Commits perdidos tras git reset --hard', en: 'Commits lost after git reset --hard' },
    intro: {
      es: 'Ayer hiciste git reset --hard HEAD~3 por error y desaparecieron tres commits con el nuevo endpoint de pagos. Nunca hiciste push. Recupéralos.',
      en: 'Yesterday you ran git reset --hard HEAD~3 by mistake and three commits with the new payments endpoint vanished. You never pushed. Get them back.',
    },
    files: { '/root/api/README.md': '# api\n\nQuery Pulse API', '/root/api/server.js': 'require("./app").listen(8080);' },
    steps: [
      {
        goal: { es: 'Mira el historial actual de la rama.', en: 'Look at the current branch history.' },
        hint: { es: 'git log --oneline', en: 'git log --oneline' },
        accept: [r('git log( \\S+)*')],
        out: (c) => GIT_LOG(c.step >= 3),
      },
      {
        goal: { es: 'Busca en el reflog dónde estaba HEAD antes del reset.', en: 'Find in the reflog where HEAD was before the reset.' },
        hint: { es: 'git reflog', en: 'git reflog' },
        accept: [r('git reflog( show)?( \\S+)*'), r('git log -g( \\S+)*')],
        out: (c) => GIT_REFLOG(c.step >= 3),
      },
      {
        goal: { es: 'Devuelve la rama a ese commit.', en: 'Move the branch back to that commit.' },
        hint: { es: 'git reset --hard b5f8a21   (o HEAD@{1})', en: 'git reset --hard b5f8a21   (or HEAD@{1})' },
        accept: [r('git reset --hard (b5f8a21\\w*|HEAD@\\{1\\})')],
        out: 'HEAD is now at b5f8a21 Payments: retry on timeout',
      },
      {
        goal: { es: 'Comprueba que los tres commits han vuelto.', en: 'Check that the three commits are back.' },
        hint: { es: 'git log --oneline', en: 'git log --oneline' },
        accept: [r('git log( \\S+)*')],
        out: GIT_LOG(true),
      },
    ],
    commands: [
      {
        re: /^git reset --hard (9d02c7e|63aa4f0|HEAD@\{[23]\})\w*$/,
        out: {
          es: '(simulado) Ese commit es anterior: perderías «Payments: retry on timeout». Usa el más reciente, b5f8a21.',
          en: '(simulated) That commit is older: you would lose "Payments: retry on timeout". Use the newest one, b5f8a21.',
        },
      },
      { re: /^git status$/, out: 'On branch main\nnothing to commit, working tree clean' },
      {
        re: /^git (checkout -b|switch -c|branch) \S+ (b5f8a21\w*|HEAD@\{1\})$/,
        out: {
          es: '(simulado) También rescataría los commits en otra rama. Aquí queremos devolver main a su sitio: git reset --hard b5f8a21',
          en: '(simulated) That would also rescue the commits on another branch. Here we want main back where it was: git reset --hard b5f8a21',
        },
      },
      {
        re: /^git push( .*)?$/,
        out: (c) =>
          c.step >= 3
            ? 'To github.com:querypulse/api.git\n   4e1d2c9..b5f8a21  main -> main'
            : { es: '(simulado) Primero recupera los commits.', en: '(simulated) Recover the commits first.' }[c.lang] ?? '',
      },
      { re: /^git (branch|branch -a)$/, out: '* main' },
    ],
    solution: ['git log --oneline', 'git reflog', 'git reset --hard b5f8a21', 'git log --oneline'],
  },
];
