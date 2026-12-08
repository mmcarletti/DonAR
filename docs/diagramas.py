"""Genera los diagramas de arquitectura de DonAR en docs/img/.

Usa la librería `diagrams` (la misma que el servidor MCP de diagramas de AWS) con los íconos
oficiales de AWS y Graphviz. Para cambiar un diagrama, editá este archivo y volvé a correrlo;
no edites los PNG a mano.

    brew install graphviz
    python3 -m venv .venv-docs && .venv-docs/bin/pip install diagrams
    .venv-docs/bin/python docs/diagramas.py

Solo se dibujan los componentes que la documentación de Amplify Gen 3 nombra (hosting con CDN,
firewall gestionado con AWS WAF, cómputo para el render del servidor, y un backend con
PostgreSQL 17, auth gestionado con Better Auth y una Data API compatible con PostgREST). Los
servicios internos que Amplify no documenta no aparecen como cajas propias.
"""

from pathlib import Path

from diagrams import Cluster, Diagram, Edge
from diagrams.aws.compute import Lambda
from diagrams.aws.devtools import CommandLineInterface
from diagrams.aws.engagement import SES
from diagrams.aws.general import GenericSDK, SamlToken, User, Users
from diagrams.aws.integration import EventbridgeScheduler
from diagrams.aws.management import CloudwatchLogs
from diagrams.aws.mobile import Amplify
from diagrams.aws.ml import Bedrock
from diagrams.aws.security import ACM, WAF, IAMRole
from diagrams.onprem.client import Client
from diagrams.onprem.container import Docker
from diagrams.onprem.database import PostgreSQL
from diagrams.onprem.network import Internet
from diagrams.onprem.vcs import Github
from diagrams.programming.framework import Nextjs

OUT = Path(__file__).parent / 'img'
OUT.mkdir(exist_ok=True)

FONT = 'Helvetica'
GRAPH = {'fontname': FONT, 'fontsize': '20', 'pad': '0.4', 'nodesep': '0.7', 'ranksep': '1.0', 'bgcolor': 'white', 'splines': 'spline'}
NODE = {'fontname': FONT, 'fontsize': '12'}
EDGE = {'fontname': FONT, 'fontsize': '11', 'color': '#5b5b5b'}

# Colores de los clústeres: AWS en naranja suave, el backend en azul, lo externo en gris.
AWS_BOX = {'bgcolor': '#fff7ec', 'pencolor': '#f29100', 'fontname': FONT, 'fontsize': '14', 'labeljust': 'l'}
BACKEND_BOX = {'bgcolor': '#eef4fb', 'pencolor': '#2b5fab', 'fontname': FONT, 'fontsize': '13', 'labeljust': 'l'}
EXT_BOX = {'bgcolor': '#f4f4f4', 'pencolor': '#9a9a9a', 'fontname': FONT, 'fontsize': '13', 'labeljust': 'l'}
FUTURE_BOX = {'bgcolor': '#fdf2f4', 'pencolor': '#b3122a', 'style': 'dashed', 'fontname': FONT, 'fontsize': '13', 'labeljust': 'l'}

RED = '#b3122a'
BLUE = '#2b5fab'
GREY = '#8a8a8a'


def arquitectura():
    """Cómo funciona DonAR desplegado en AWS Amplify (entorno preview)."""
    with Diagram(
        'DonAR en AWS Amplify (us-east-1)',
        filename=str(OUT / 'arquitectura'),
        show=False,
        direction='TB',
        graph_attr={**GRAPH, 'ranksep': '0.8', 'nodesep': '1.0', 'fontsize': '24'},
        node_attr={**NODE, 'fontsize': '14'},
        edge_attr={**EDGE, 'fontsize': '13'},
    ):
        with Cluster('Personas', graph_attr=EXT_BOX):
            visitante = Users('Visitante\n(sin cuenta)')
            donante = User('Donante')
            personal = User('Personal del\nbanco de sangre')

        navegador = Client('Navegador\n(SDK de Amplify)')
        osm = Internet('Mosaicos del mapa\n(OpenStreetMap,\nfuera de AWS)')

        with Cluster('AWS Amplify · app "donar"', graph_attr=AWS_BOX):
            with Cluster('Hosting', graph_attr=AWS_BOX):
                firewall = WAF('Firewall gestionado\n(AWS WAF)')
                cdn = Amplify('CDN global (CloudFront)\n+ certificado')
                ssr = Nextjs('Next.js 16\nrender en servidor')

            with Cluster('Backend del entorno (una rama por entorno)', graph_attr=BACKEND_BOX):
                auth = SamlToken('Auth (Better Auth)\n+ mails de verificación')
                api = GenericSDK('Data API\n(PostgREST)')
                db = PostgreSQL('PostgreSQL 17\nRLS en cada tabla')

            logs = CloudwatchLogs('CloudWatch Logs')

        for persona in (visitante, donante, personal):
            persona >> Edge(color=GREY) >> navegador

        # Los tres pasos del hosting en una fila: flechas invisibles los ponen a la misma altura y la
        # cadena visible no impone orden vertical (constraint=false).
        navegador >> Edge(label='páginas (HTTPS)') >> firewall
        navegador >> Edge(style='invis') >> cdn
        navegador >> Edge(style='invis') >> ssr
        firewall >> Edge(constraint='false') >> cdn
        cdn >> Edge(constraint='false') >> ssr
        ssr >> Edge(label='portada: stock y colectas\n(clave publicable, rol anon)', color=BLUE) >> api
        navegador >> Edge(label='ingresar / registrarse', color=RED) >> auth
        navegador >> Edge(label='perfil, turnos, panel del banco\n(clave publicable + token)', color=RED, style='bold') >> api
        api >> Edge(label='consulta como anon\no authenticated', color=BLUE) >> db
        auth >> Edge(label='usuarios y sesiones', color=GREY) >> db
        navegador >> Edge(label='mapa', color=GREY, style='dotted') >> osm
        ssr >> Edge(color=GREY, style='dotted') >> logs


def despliegue():
    """Cómo llega el código a AWS y qué rol usa cada parte."""
    with Diagram(
        'Cómo se despliega',
        filename=str(OUT / 'despliegue'),
        show=False,
        direction='LR',
        graph_attr=GRAPH,
        node_attr=NODE,
        edge_attr=EDGE,
    ):
        with Cluster('Código y CLI', graph_attr=EXT_BOX):
            repo = Github('github.com/mmcarletti/DonAR\n(código, migrations/, seeds/)')
            cli = CommandLineInterface('aws amplifygen3 deploy\n(perfil f1var)')

        with Cluster('AWS Amplify · app "donar"', graph_attr=AWS_BOX):
            build = Amplify('Build en la nube\n(Node.js 24, adaptador Next.js)')
            role = IAMRole('Rol del entorno\n(lo crea la CLI)')
            with Cluster('Entornos', graph_attr=AWS_BOX):
                preview = Amplify('preview\nURL de prueba')
                prod = Amplify('production\n(todavía no)')
            with Cluster('Backend por entorno', graph_attr=BACKEND_BOX):
                migr = PostgreSQL('migrations/ aplicadas\n+ lint de RLS')
            cert = ACM('Certificados\ngestionados')

        repo >> Edge(label='lo que está en git\n(sin .secrets/ ni node_modules)') >> cli
        cli >> Edge(label='sube el código') >> build
        role >> Edge(label='permisos del build', style='dashed', color=GREY) >> build
        build >> Edge(label='aplica migraciones', color=BLUE) >> migr
        build >> Edge(label='publica', color=RED) >> preview
        build >> Edge(label='con OK explícito', style='dashed', color=GREY) >> prod
        cert >> Edge(style='dotted', color=GREY) >> preview


def local():
    """El stack local de desarrollo (aws amplifygen3 local run)."""
    with Diagram(
        'Desarrollo local (aws amplifygen3 local run)',
        filename=str(OUT / 'local'),
        show=False,
        direction='LR',
        graph_attr=GRAPH,
        node_attr=NODE,
        edge_attr=EDGE,
    ):
        dev = Client('Navegador\nlocalhost:3000')
        with Cluster('Tu Mac', graph_attr=EXT_BOX):
            nxt = Nextjs('next dev\n:3000')
            with Cluster('Docker', graph_attr=BACKEND_BOX):
                with Cluster('Contenedor del backend local', graph_attr=BACKEND_BOX):
                    backend = Docker('Auth + Data API\n:3001')
                    db = PostgreSQL('PostgreSQL 17\n:5432')
                mailpit = Docker('Mailpit\n(mails de prueba) :8025')

        dev >> nxt
        dev >> Edge(label='SDK (cookie de sesión)', color=RED) >> backend
        nxt >> Edge(label='portada (anon)', color=BLUE) >> backend
        backend >> db
        backend >> Edge(label='verificación', style='dashed', color=GREY) >> mailpit


def avisos():
    """Propuesta para la fase 2: avisos por mail y asistente. Nada de esto existe todavía."""
    with Diagram(
        'Fase 2 (propuesta): avisos por mail',
        filename=str(OUT / 'avisos'),
        show=False,
        direction='LR',
        graph_attr=GRAPH,
        node_attr=NODE,
        edge_attr=EDGE,
    ):
        personal = User('Personal del banco')
        donante = User('Donante')

        with Cluster('Ya existe', graph_attr=BACKEND_BOX):
            api = GenericSDK('Data API')
            db = PostgreSQL('PostgreSQL\nstock, donantes,\ndonaciones')

        with Cluster('Fase 2 · avisos (en preview, apagada)', graph_attr=FUTURE_BOX):
            sched = EventbridgeScheduler('EventBridge Scheduler\n(cada mañana)')
            fn = Lambda('Lambda "avisos"\nquién necesita aviso')
            ses = SES('Amazon SES\nremitente propio verificado')
            bedrock = Bedrock('Bedrock: "¿Puedo donar?"\n(propuesta)')

        personal >> Edge(label='marca un grupo\nen crítico', color=RED) >> api >> db
        sched >> Edge(label='dispara') >> fn
        fn >> Edge(label='lee con permisos\nde servidor (IAM)', color=BLUE) >> api
        fn >> Edge(label='"falta tu grupo"\n"ya podés volver"', color=RED) >> ses >> donante
        donante >> Edge(label='pregunta', style='dashed', color=GREY) >> bedrock


if __name__ == '__main__':
    arquitectura()
    despliegue()
    local()
    avisos()
    for p in sorted(OUT.glob('*.png')):
        print(p.relative_to(OUT.parent.parent))
