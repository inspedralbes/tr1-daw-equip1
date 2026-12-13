# Funcionament del joc

## Premissa

Els jugadors viuen en un poble 2D i són vilatans o llops. Els vilatans guanyen
si eliminen tots els llops. Els llops guanyen quan els seus vius són igual o més
que els vilatans vius.

## Estat inicial

- Els usuaris entren amb nom o tester.
- Es creen o s'uneixen a una sala de 6 o 8 persones.
- Trien una skin única i marquen que estan llestos.
- L'amfitrió comença només quan tots compleixen les dues condicions.

## Repartiment

- 6 jugadors: 1 llop.
- 8 jugadors: 2 llops.
- Sales incompletes: almenys 1 llop i proporció segons els nombres reals.
- El rol es guarda al socket i s'envia només en privat.
- Els altres jugadors reben formes i posicions, mai el rol en text públic.

## Entrada al mapa

El backend assigna una casa lliure i una skin validada. El jugador rep:

- la seva posició d'inici
- el nom i personatge
- els altres jugadors
- si és dia o nit
- si ja estava mort

El mapa té col·lisions, zones de casa, plaça i exterior, parets i objectes
interactius. La càmera segueix el personatge local.

## Dia

El primer dia dura 120 segons i els següents 180.

Durant el dia els jugadors poden:

- moure's
- parlar en el canal de vius
- consultar el tauler
- visitar el pozo si els ha estat assignat
- debatre i votar quan arriba la fase

De nit, els vilatans vius estan als llits i no poden moure's.

## La nit

La nit dura 30 segons.

- Només els llops poden triar víctima.
- Els llops premien E al costat de la porta d'un jugador.
- Els llops poden usar el panell per veure les decisions i abstindre-se.
- Tots els llops vius han de votar a la mateixa víctima.
- Si falta un vot, n'hi ha una abstenció o les víctimes difereixen: no mor ningú.

Quan passa a dia, el backend aplica la víctima i emet `amanecer`.

## Votació diürna

Quan queden 70 segons del dia:

1. Avís de 10 segons.
2. Quan queden 60: els jugadors vius queden ordenats i teleportats a la plaça.
3. Durant 40 segons hi ha debat.
4. Quan queden 20: s'obre el desplegable de votació durant 20 segons.
5. El backend compta els vots.

Resultats:

- més votades sense empat: aquell jugador queda mort per votació
- empat: ningú mor
- cap vot: ningú mor

Els jugadors morts no voten i no poden veure el canal dels vius.

## El pozo

Cada amanecer el servidor tria aleatòriament un jugador viu que encara no hagi
tingut el torn. El circuit reinicia quan tots els vius n'han tingut.

- Tot el poble veu qui té el torn.
- Només el jugador seleccionat pot demanar la pista.
- La pista no es publica a tota la sala.

## Xat i morts

- `vivos`: només el reben els jugadors vius.
- `muertos`: només el reben els jugadors morts.
- Els missatges de sistema sobre eliminacions i sortides van a tota la partida.
- Un missatge es limita a 200 caràcters i es pot mantenir fins a 100 entrades al store.

## Fi de partida

Els vilatans guanyen quan `lobosVivos === 0`.

Els llops guanyen quan `lobosVivos >= aldeanosVivos`.

Quan acaba:

- s'atura el rellotge
- s'envia `finDePartida`
- s'ensenya el vencedor i els noms dels llops
- la partida es marca com acabada

## Veu per proximitat

La veu es basa en WebRTC i la distància 2D entre jugadors:

- fins a 40 píxels: volum complet
- fins a 200 píxels: es baixa progressivament
- més enllà de 200 píxels: normalment no es percep

Socket.IO només intercanvia SDP i ICE. Coturn retransmet les connexions quan
els navegadors no poden connectar directament.

## Recuperació i sortida

Una desconnexió temporal pot recuperar el jugador si torna dins de 2 minuts.
La recuperació utilitza l'estat del procés i es pot perdre si el backend reinicia.

Una sortida explícita o una desconnexió superior a 2 minuts elimina la unitat
del mapa i allibera la seva casa.
