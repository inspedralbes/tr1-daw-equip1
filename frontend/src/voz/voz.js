
const RADIO_VOZ = 300;

export function crearVoz(socket, miId, actualizarEstado) {
    let microfono = null;
    let microfonoActivo = true;
    let esDeNoche = false;

    let posicionLocal = { x: null, y: null };
    let jugadoresActuales = {};

    const conexiones = new Map();

    function avisarEstado(estado) {
        actualizarEstado(estado, microfonoActivo);
    }

    // Crear una conexión WebRTC con otro jugador
    function crearConexion(id) {
        if (conexiones.has(id)) {
            return conexiones.get(id);
        }

        const conexion = new RTCPeerConnection({
            iceServers: [
                { urls: 'stun:stun.l.google.com:19302' }
            ]
        });

        const datos = {
            conexion,
            audio: null,
            candidatosPendientes: []
        };

        conexiones.set(id, datos);

        // Añadir nuestro micrófono
        if (microfono) {
            microfono.getTracks().forEach(track => {
                conexion.addTrack(track, microfono);
            });
        }

        // Enviar candidatos ICE
        conexion.onicecandidate = evento => {
            if (evento.candidate) {
                socket.emit('voz:ice', {
                    destino: id,
                    candidato: evento.candidate
                });
            }
        };

        // Recibir el audio del otro jugador
        conexion.ontrack = evento => {
            const audio = new Audio();

            audio.srcObject = evento.streams[0];
            audio.autoplay = true;
            audio.playsInline = true;
            audio.volume = 0;

            datos.audio = audio;

            audio.play().catch(() => {
                avisarEstado('Pulsa la pantalla para permitir el audio');
            });

            actualizarVolumenes();
        };

        return datos;
    }

    // Aplicar candidatos ICE que hayan llegado antes de la descripción
    async function aplicarCandidatos(datos) {
        for (const candidato of datos.candidatosPendientes) {
            await datos.conexion.addIceCandidate(candidato);
        }

        datos.candidatosPendientes = [];
    }

    // Iniciar una conexión con otro jugador
    async function agregarJugador(id) {
        if (!id || id === miId || conexiones.has(id)) {
            return;
        }

        await microfonoListo;

        // Solo uno de los dos jugadores crea la oferta
        if (miId.localeCompare(id) > 0) {
            return;
        }

        try {
            const datos = crearConexion(id);

            const oferta = await datos.conexion.createOffer();
            await datos.conexion.setLocalDescription(oferta);

            socket.emit('voz:oferta', {
                destino: id,
                oferta: datos.conexion.localDescription
            });
        } catch (error) {
            console.error('Error creando oferta de voz:', error);
        }
    }

    // Recibir una oferta
    async function alRecibirOferta(datos) {
        await microfonoListo;

        try {
            const conexion = crearConexion(datos.desde);

            await conexion.conexion.setRemoteDescription(datos.oferta);
            await aplicarCandidatos(conexion);

            const respuesta = await conexion.conexion.createAnswer();
            await conexion.conexion.setLocalDescription(respuesta);

            socket.emit('voz:respuesta', {
                destino: datos.desde,
                respuesta: conexion.conexion.localDescription
            });
        } catch (error) {
            console.error('Error recibiendo oferta de voz:', error);
        }
    }

    // Recibir una respuesta
    async function alRecibirRespuesta(datos) {
        const conexion = conexiones.get(datos.desde);

        if (!conexion) return;

        try {
            await conexion.conexion.setRemoteDescription(datos.respuesta);
            await aplicarCandidatos(conexion);
        } catch (error) {
            console.error('Error recibiendo respuesta de voz:', error);
        }
    }

    // Recibir candidatos ICE
    async function alRecibirIce(datos) {
        const conexion = conexiones.get(datos.desde);

        if (!conexion) return;

        try {
            if (conexion.conexion.remoteDescription) {
                await conexion.conexion.addIceCandidate(datos.candidato);
            } else {
                conexion.candidatosPendientes.push(datos.candidato);
            }
        } catch (error) {
            console.error('Error añadiendo candidato ICE:', error);
        }
    }

    socket.on('voz:oferta', alRecibirOferta);
    socket.on('voz:respuesta', alRecibirRespuesta);
    socket.on('voz:ice', alRecibirIce);

    // Iniciar el micrófono
    async function iniciarMicrofono() {
        try {
            microfono = await navigator.mediaDevices.getUserMedia({
                audio: true
            });

            microfono.getAudioTracks().forEach(track => {
                track.enabled = microfonoActivo && !esDeNoche;
            });

            avisarEstado('Micrófono activado');

            return true;
        } catch (error) {
            microfonoActivo = false;
            avisarEstado('No se ha podido acceder al micrófono');

            console.error('Error accediendo al micrófono:', error);

            return false;
        }
    }

    // La promesa permite esperar a que el permiso del micrófono se resuelva
    const microfonoListo = iniciarMicrofono();

    // Activar o silenciar nuestro micrófono
    function alternarMicrofono() {
        if (!microfono || esDeNoche) return;

        microfonoActivo = !microfonoActivo;

        microfono.getAudioTracks().forEach(track => {
            track.enabled = microfonoActivo;
        });

        avisarEstado(
            microfonoActivo
                ? 'Micrófono activado'
                : 'Micrófono silenciado'
        );
    }

    // Cambiar entre día y noche
    function cambiarNoche(noche) {
        esDeNoche = noche;

        if (microfono) {
            microfono.getAudioTracks().forEach(track => {
                track.enabled = microfonoActivo && !esDeNoche;
            });
        }

        actualizarVolumenes();

        avisarEstado(
            noche
                ? 'Voz desactivada durante la noche'
                : microfono
                    ? microfonoActivo
                        ? 'Micrófono activado'
                        : 'Micrófono silenciado'
                    : 'Micrófono no disponible'
        );
    }

    // Actualizar mi posición
    function actualizarPosicionLocal(x, y) {
        posicionLocal = { x, y };
        actualizarVolumenes();
    }

    // Actualizar posiciones de los demás jugadores
    function actualizarPosiciones(jugadores) {
        jugadoresActuales = jugadores;
        actualizarVolumenes();
    }

    // Calcular el volumen según la distancia
    function actualizarVolumenes() {
        conexiones.forEach((datos, id) => {
            if (!datos.audio) return;

            const jugador = jugadoresActuales[id];

            if (
                esDeNoche ||
                posicionLocal.x === null ||
                posicionLocal.y === null ||
                !jugador ||
                jugador.x == null ||
                jugador.y == null
            ) {
                datos.audio.volume = 0;
                return;
            }

            const distancia = Math.hypot(
                posicionLocal.x - jugador.x,
                posicionLocal.y - jugador.y
            );

            datos.audio.volume = Math.max(
                0,
                Math.min(1, 1 - distancia / RADIO_VOZ)
            );
        });
    }

    // Cerrar la conexión con un jugador
    function quitarJugador(id) {
        const datos = conexiones.get(id);

        if (!datos) return;

        datos.conexion.close();

        if (datos.audio) {
            datos.audio.pause();
            datos.audio.srcObject = null;
        }

        conexiones.delete(id);
    }

    // Cerrar todo al abandonar el pueblo
    function cerrar() {
        socket.off('voz:oferta', alRecibirOferta);
        socket.off('voz:respuesta', alRecibirRespuesta);
        socket.off('voz:ice', alRecibirIce);

        conexiones.forEach((datos, id) => {
            quitarJugador(id);
        });

        if (microfono) {
            microfono.getTracks().forEach(track => track.stop());
            microfono = null;
        }
    }

    return {
        agregarJugador,
        quitarJugador,
        actualizarPosicionLocal,
        actualizarPosiciones,
        cambiarNoche,
        alternarMicrofono,
        cerrar
    };
}