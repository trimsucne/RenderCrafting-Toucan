// Historia: el contexto de la protesta social universitaria en cada
// marcha. Cada nivel tiene una introducción (antes de marchar), hitos
// en la ruta (placas que se leen al pasar, sin detener el juego) y un
// cierre en la plaza.
//
// Los hechos y sus fuentes están en HISTORIA.md. Donde las fuentes no
// coinciden (cifras, nombres) el texto lo dice o se queda en lo que
// todas confirman. Revisar antes de presentar.

const HISTORY = {
  // at: fracción de la ruta donde está la placa.
  distrital: {
    kicker: "Bogotá · Universidad Distrital",
    intro: "La Distrital nació en 1948 como universidad municipal de " +
      "Bogotá y en 1957 tomó su nombre actual. En septiembre de 2019 sus " +
      "estudiantes salieron a las calles a denunciar un desfalco de más " +
      "de 10.000 millones de pesos en su instituto de extensión: la " +
      "Procuraduría terminó destituyendo al responsable.",
    milestones: [
      {
        at: 0.3,
        title: "Art. 37",
        text: "«Toda parte del pueblo puede reunirse y manifestarse " +
          "pública y pacíficamente.» Constitución Política de 1991."
      },
      {
        at: 0.62,
        title: "23 de noviembre de 2019",
        text: "En el centro de Bogotá, durante el Paro Nacional, Dilan Cruz, " +
          "de 18 años, recibió el disparo de un agente del ESMAD. Murió " +
          "dos días después. Una corte condenó luego a la Policía por " +
          "falla en el servicio."
      }
    ],
    closing: "La primera marcha llegó a la Plaza de Bolívar, frente al " +
      "Congreso: el lugar donde terminan casi todas las marchas del país."
  },

  udea: {
    kicker: "Medellín · Universidad de Antioquia",
    intro: "La Universidad de Antioquia, fundada en 1803, es una de las " +
      "más antiguas del país. En el paro nacional universitario de 2018, " +
      "sus estudiantes estuvieron en asamblea permanente desde septiembre " +
      "y en enero de 2019 la UdeA seguía en paro.",
    milestones: [
      {
        at: 0.35,
        title: "7 de agosto de 1999",
        text: "Gustavo Marulanda, líder estudiantil y estudiante de " +
          "Filosofía de la UdeA, fue asesinado en Medellín. Meses antes " +
          "había advertido sobre la privatización de la universidad " +
          "pública. La universidad lo recuerda como uno de sus " +
          "estudiantes caídos."
      },
      {
        at: 0.7,
        title: "Hacia el centro",
        text: "Esta ruta baja por la Carrera 53 (Avenida Cundinamarca). " +
          "El Parque de las Luces, en el centro de Medellín, ha sido " +
          "punto de llegada de marchas estudiantiles."
      }
    ],
    closing: "La marcha de la UdeA llegó al Parque de las Luces, en el " +
      "centro de Medellín."
  },

  nacional: {
    kicker: "Bogotá · Universidad Nacional",
    intro: "Cada 8 y 9 de junio Colombia conmemora el Día del Estudiante " +
      "Caído. El 8 de junio de 1929 murió el estudiante Gonzalo Bravo " +
      "Pérez. Veinticinco años después, el 8 de junio de 1954, Uriel " +
      "Gutiérrez, estudiante de la Nacional, murió a manos de la fuerza " +
      "pública; al día siguiente, la marcha de protesta por la Carrera " +
      "Séptima fue atacada y murieron más estudiantes (las cifras varían " +
      "según la fuente).",
    milestones: [
      {
        at: 0.25,
        title: "2011: la MANE",
        text: "La Mesa Amplia Nacional Estudiantil se opuso a la reforma de " +
          "la Ley 30 de educación superior. Tras un paro nacional y la " +
          "marcha del 10 de noviembre a la Plaza de Bolívar, el Gobierno " +
          "retiró la reforma."
      },
      {
        at: 0.6,
        title: "Calle 26",
        text: "Esta es la salida de la Nacional hacia el centro: por aquí " +
          "han pasado las grandes marchas universitarias de Bogotá."
      },
      {
        at: 0.85,
        title: "9 de junio de 1954",
        text: "Cerca de tres mil estudiantes de universidades públicas y " +
          "privadas marcharon por la Séptima para protestar por la muerte " +
          "de Uriel Gutiérrez. La marcha fue reprimida a bala."
      }
    ],
    closing: "Dos marchas ya esperan en la Plaza de Bolívar."
  },

  pedagogica: {
    kicker: "Bogotá · Universidad Pedagógica Nacional",
    intro: "La Pedagógica forma a los maestros del país. Nació en 1955 " +
      "como Universidad Pedagógica Nacional Femenina, impulsada por la " +
      "pedagoga Franzisca Radke, y desde 1962 es mixta y tiene su nombre " +
      "actual. Su sede de la Calle 72 ha sido escenario frecuente de " +
      "protestas y de enfrentamientos con el ESMAD.",
    milestones: [
      {
        at: 0.3,
        title: "2018: paro nacional universitario",
        text: "Desde la marcha del 10 de octubre de 2018, más de veinte " +
          "universidades públicas entraron en paro por el déficit de " +
          "financiación. El 14 de diciembre, estudiantes y Gobierno " +
          "firmaron un acuerdo con más de 4,5 billones de pesos " +
          "adicionales para la educación superior pública."
      },
      {
        at: 0.65,
        title: "Carrera Séptima",
        text: "La Séptima lleva a la Plaza de Bolívar. Por ella marcharon " +
          "los estudiantes el 9 de junio de 1954."
      }
    ],
    closing: "Tres marchas llenan la Plaza de Bolívar."
  },

  univalle: {
    kicker: "Cali · Universidad del Valle",
    intro: "El 26 de febrero de 1971, la represión de una protesta de la " +
      "Universidad del Valle dejó estudiantes muertos en Cali (las " +
      "fuentes hablan de varios, entre ellos Edgar Mejía Vargas, " +
      "«Jalisco») y la ciudad en estado de sitio. De ahí salió el " +
      "Programa Mínimo, que unió al movimiento estudiantil de todo el país.",
    milestones: [
      {
        at: 0.25,
        title: "El Programa Mínimo (1971)",
        text: "Pedía, entre otras cosas, sacar a los gremios y a la Iglesia " +
          "de los consejos superiores de las universidades y garantizar " +
          "su presupuesto."
      },
      {
        at: 0.55,
        title: "Paro Nacional de 2021",
        text: "Desde el 28 de abril de 2021, Cali fue uno de los centros " +
          "del Paro Nacional. Brigadas de salud de estudiantes de " +
          "Univalle atendieron a manifestantes en puntos como Puerto " +
          "Resistencia."
      },
      {
        at: 0.82,
        title: "Calle 13",
        text: "La Calle 13 une la ciudad universitaria de Meléndez con el " +
          "centro de Cali."
      }
    ],
    closing: "Bogotá, Medellín y Cali marcharon hasta sus plazas."
  }
};

// Textos generales: los créditos del menú.
const HISTORY_CREDITS =
  "Hechos tomados de prensa colombiana (El Tiempo, El Espectador, " +
  "Semana, La FM, Portafolio, RTVC), del Ministerio de Educación y de " +
  "artículos académicos (revistas de la Universidad Nacional, la " +
  "Universidad del Valle y la Universidad de Antioquia). La lista " +
  "completa está en HISTORIA.md.\n\n" +
  "Sobre el ESMAD: se creó en 1999. En noviembre de 2022 pasó a " +
  "llamarse UNDMO (Unidad de Diálogo y Mantenimiento del Orden) y en " +
  "octubre de 2026 la Policía la reemplazó por una Unidad Nacional " +
  "Antidisturbios que volvió a incluir al ESMAD.\n\n" +
  "Mapas: © OpenStreetMap contributors (ODbL). Rutas a pie: OSRM.\n" +
  "Texturas: ambientCG (CC0): Plaster001, Bricks060, Concrete034, " +
  "Asphalt031, PavingStones138.\n" +
  "Personajes homenaje: Antanas Mockus, María Cano, Jaime Garzón, " +
  "Franzisca Radke y Estanislao Zuleta, representados de forma " +
  "estilizada y sin afiliación.\n" +
  "Cántico: «¡Se vive, se siente, Colombia está presente!».\n\n" +
  "Los personajes del juego son ficticios.";
