// Funciones para leer los datos del mapa de Tiled.

// Tiled guarda las propiedades como lista: [{ name: 'radio', value: 44 }]
// Esta función las devuelve como objeto: { radio: 44 }
export function obtenerPropiedades(objetoDeTiled) {
    const resultado = {};
    if (objetoDeTiled.properties === undefined) {
        return resultado;
    }
    for (const propiedad of objetosDeTiled.properties) {
        resultado[propiedad.name] = propiedad.value;
    }
    return resultado;
}

// Saca el nombre de la imagen sin carpeta ni extención: "objetos/pozo.png" da "pozo"
export function nombreDeImagen(ruta) {
    const partes = ruta.split('/');
    const archivo = partes[partes.length - 1]
    return archivo.replace('.png', '');
}

// Devuelve true si el punto (x, y) está dentro de la zona (rectángulo o elipse)
