import {
  makeCoachPlay,
  type CoachBallFlight,
  type CoachKind,
  type CoachLocale,
  type CoachPiece,
  type CoachPitch,
  type CoachPlay,
} from "./model";
import { coachFieldLayout, type FieldPoint } from "./field-layout";
import { localized, type CoachSport } from "./sports";

type Copy = readonly [string, string];
type Point = FieldPoint;
type Route = readonly ["run" | "pass" | "kick", Point, Point, number?];
type Mark = readonly [CoachKind, Point, string?];
type Step = {
  title: Copy;
  notes: Copy;
  player: Point;
  support: Point;
  ball: Point;
  route?: Route;
  flight?: CoachBallFlight;
  pieces: readonly Mark[];
};
type Preset = {
  title: Copy;
  goal: Copy;
  pitch: CoachPitch;
  category: CoachPlay["category"];
  marks: readonly Mark[];
  players: Copy;
  equipment: Copy;
  progress: Copy;
  steps: readonly Step[];
};

const presets: Record<Exclude<CoachSport, "rugby">, Preset | readonly Preset[]> = {
  football: [
    {
      title: ["Ecke auf den zweiten Pfosten", "Far-post corner"],
      goal: [
        "Den ersten Raum besetzen und den zweiten Pfosten mit Tempo anlaufen.",
        "Occupy the near space and arrive at the far post at speed.",
      ],
      pitch: "penalty-area",
      category: "set-piece",
      marks: [["attack", [104.5, -1.65], "11"]],
      players: ["Zwei Läufer, ein Eckenschütze und zwei Verteidiger", "Two runners, a corner taker and two defenders"],
      equipment: ["Bälle, Tor und Eckfahne", "Balls, goal and corner flag"],
      progress: [
        "Einen weiteren Verteidiger am zweiten Pfosten stellen. Der Schütze hebt erst den Blick, dann die Flanke.",
        "Add another defender at the far post. The taker checks the run before crossing.",
      ],
      steps: [
        {
          title: ["Die Ecke vorbereiten", "Set up at the corner"],
          notes: [
            "Die Flanke kommt von links. Der erste Läufer bindet die Abwehr am kurzen Pfosten.",
            "The cross comes from the left. The first runner draws a defender to the near post.",
          ],
          player: [91, 24],
          support: [89, 49],
          ball: [104.55, 0.45],
          route: ["pass", [104.55, 0.45], [99.2, 39.5], 40],
          flight: "pass",
          pieces: [
            ["defence", [96, 27], "4"],
            ["defence", [103.3, 33.3], "1"],
          ],
        },
        {
          title: ["Den ersten Raum besetzen", "Occupy the near space"],
          notes: [
            "Der erste Läufer bindet den Verteidiger. Die Flanke fällt hinter ihn.",
            "The first runner draws the defender. The cross drops behind them.",
          ],
          player: [98, 27.5],
          support: [97.4, 40.5],
          ball: [99.2, 39.5],
          route: ["kick", [99.2, 39.5], [106.25, 35.9]],
          flight: "ground",
          pieces: [
            ["defence", [99, 29.9], "4"],
            ["defence", [102.8, 32.5], "1"],
          ],
        },
        {
          title: ["Am zweiten Pfosten abschließen", "Finish at the far post"],
          notes: [
            "Spät in den Ball laufen und ihn flach zwischen die Pfosten lenken.",
            "Arrive late and guide the finish low between the posts.",
          ],
          player: [98.4, 24.9],
          support: [100, 38.1],
          ball: [106.25, 35.9],
          pieces: [
            ["defence", [99.4, 29.4], "4"],
            ["defence", [103, 33.4], "1"],
          ],
        },
      ],
    },
    {
      title: ["Spielaufbau über außen", "Build-up down the wing"],
      goal: [
        "Mit der Breite den Außenverteidiger binden und den Halbraum für den Steilpass öffnen.",
        "Use the width to pin the full-back and open the half-space for the through ball.",
      ],
      pitch: "half",
      category: "attack",
      marks: [],
      players: ["Flügel (7), Zehner (10) und zwei Verteidiger", "Winger (7), number 10 and two defenders"],
      equipment: ["Bälle, Tor, zwei Leibchenfarben", "Balls, goal and two bib colours"],
      progress: [
        "Einen dritten Verteidiger ergänzen. Der Flügel entscheidet selbst zwischen Steilpass und Dribbling.",
        "Add a third defender. The winger chooses between the through ball and the dribble.",
      ],
      steps: [
        {
          title: ["Breite herstellen", "Create width"],
          notes: [
            "Die 10 dreht sich auf und spielt flach auf den Flügel. Die 7 steht so breit wie möglich an der Seitenlinie.",
            "The 10 turns and plays a flat pass to the wing. The 7 stays as wide as possible on the touchline.",
          ],
          player: [66, 7],
          support: [60, 34],
          ball: [60.6, 33.4],
          route: ["pass", [60.6, 33.4], [66.4, 7.8]],
          flight: "ground",
          pieces: [
            ["defence", [72, 12], "2"],
            ["defence", [75, 33], "5"],
          ],
        },
        {
          title: ["Steil in den Halbraum", "Through ball into the half-space"],
          notes: [
            "Der Außenverteidiger rückt heraus. Die 10 startet in seinen Rücken, die 7 spielt sofort steil.",
            "The full-back steps out. The 10 runs in behind and the 7 plays the through ball first time.",
          ],
          player: [66.6, 8],
          support: [74, 27],
          ball: [66.4, 7.8],
          route: ["pass", [66.4, 7.8], [85.5, 18.5]],
          flight: "ground",
          pieces: [
            ["defence", [70, 11], "2"],
            ["defence", [80, 30], "5"],
          ],
        },
        {
          title: ["Flach zurücklegen", "Cut the ball back"],
          notes: [
            "Die 10 nimmt den Ball mit Blick zum Tor an und legt flach auf den Elfmeterpunkt zurück. Die 7 läuft diagonal ein.",
            "The 10 receives facing goal and cuts the ball back to the penalty spot. The 7 arrives on a diagonal run.",
          ],
          player: [84, 14],
          support: [85, 19],
          ball: [85.5, 18.5],
          route: ["pass", [85.5, 18.5], [93.5, 31]],
          flight: "ground",
          pieces: [
            ["defence", [82.5, 23], "2"],
            ["defence", [95, 36], "5"],
          ],
        },
        {
          title: ["Direkt abschließen", "Finish first time"],
          notes: [
            "Die 7 schießt mit dem ersten Kontakt flach ins lange Eck.",
            "The 7 finishes low into the far corner with the first touch.",
          ],
          player: [93, 31.5],
          support: [86, 21],
          ball: [93.5, 31],
          route: ["kick", [93.5, 31], [104.7, 36.5]],
          flight: "ground",
          pieces: [
            ["defence", [89, 25], "2"],
            ["defence", [97.5, 36.5], "5"],
          ],
        },
        {
          title: ["Tor", "Goal"],
          notes: ["Nachsetzen, falls der Torwart abprallen lässt.", "Follow in if the keeper spills the shot."],
          player: [96, 32],
          support: [88, 22],
          ball: [104.7, 36.5],
          pieces: [
            ["defence", [91, 27.5], "2"],
            ["defence", [99.5, 36.5], "5"],
          ],
        },
      ],
    },
    {
      title: ["Rondo 4 gegen 2", "Rondo 4 v 2"],
      goal: [
        "Mit wenigen Kontakten den Ball halten und den Pass zwischen den Verteidigern finden.",
        "Keep the ball with few touches and find the pass between the two defenders.",
      ],
      pitch: "half",
      category: "drill",
      marks: [
        ["cone", [60, 24]],
        ["cone", [80, 24]],
        ["cone", [60, 44]],
        ["cone", [80, 44]],
      ],
      players: [
        "Vier Spieler außen, zwei Verteidiger in der Mitte, Feld 20 × 20 m",
        "Four players outside, two defenders in the middle, 20 × 20 m area",
      ],
      equipment: ["Vier Hütchen, Bälle, Leibchen", "Four cones, balls and bibs"],
      progress: [
        "Zwei Kontakte, dann nur noch einen. Wer den Ball verliert, wechselt in die Mitte.",
        "Two touches, then one. Whoever loses the ball swaps into the middle.",
      ],
      steps: [
        {
          title: ["Offen anbieten", "Show for the ball"],
          notes: [
            "Die Außenspieler stehen auf den Linien und bieten sich seitlich an.",
            "The outside players stand on the lines and offer an angle to the side.",
          ],
          player: [61.2, 34],
          support: [70, 25.2],
          ball: [62.4, 34],
          route: ["pass", [62.4, 34], [70, 26.4]],
          flight: "ground",
          pieces: [
            ["attack", [78.8, 34], "6"],
            ["attack", [70, 42.8], "8"],
            ["defence", [67, 32], "2"],
            ["defence", [72, 37], "3"],
          ],
        },
        {
          title: ["Verlagern", "Switch the play"],
          notes: [
            "Mit dem ersten Kontakt in Richtung des nächsten Passes annehmen.",
            "Take the first touch towards the next pass.",
          ],
          player: [61.2, 34],
          support: [70, 25.2],
          ball: [70, 26.4],
          route: ["pass", [70, 26.4], [77.6, 34]],
          flight: "ground",
          pieces: [
            ["attack", [78.8, 34], "6"],
            ["attack", [70, 42.8], "8"],
            ["defence", [70, 29.2], "2"],
            ["defence", [73.2, 35.2], "3"],
          ],
        },
        {
          title: ["Durch die Mitte", "Split the defenders"],
          notes: [
            "Stehen die Verteidiger weit auseinander, geht der Pass flach durch die Mitte.",
            "When the defenders split, play the flat pass through the middle.",
          ],
          player: [61.2, 34],
          support: [70, 25.2],
          ball: [77.6, 34],
          route: ["pass", [77.6, 34], [70, 41.6]],
          flight: "ground",
          pieces: [
            ["attack", [78.8, 34], "6"],
            ["attack", [70, 42.8], "8"],
            ["defence", [75.2, 30.8], "2"],
            ["defence", [68.4, 36.4], "3"],
          ],
        },
        {
          title: ["Ball gesichert", "Ball kept"],
          notes: [
            "Zählt die Pässe in Folge. Zehn Pässe ergeben einen Punkt.",
            "Count consecutive passes. Ten passes score a point.",
          ],
          player: [61.2, 34],
          support: [70, 25.2],
          ball: [70, 41.6],
          pieces: [
            ["attack", [78.8, 34], "6"],
            ["attack", [70, 42.8], "8"],
            ["defence", [71, 35.6], "2"],
            ["defence", [67.2, 38.8], "3"],
          ],
        },
      ],
    },
  ],
  "ice-hockey": {
    title: ["Überzahl aus dem Slot", "Power play from the slot"],
    goal: [
      "Die Box zur Bande ziehen und mit einem Pass in den Slot abschließen.",
      "Pull the box towards the boards and release a pass into the slot.",
    ],
    pitch: "zone",
    category: "attack",
    marks: [],
    players: ["Zwei Angreifer und ein Verteidiger im Ausschnitt", "Two attackers and one defender in the drill area"],
    equipment: ["Pucks, Schläger, Tor", "Pucks, sticks and goal"],
    progress: [
      "Den Pass aus der Bewegung spielen und eine zweite Abwehrperson ergänzen.",
      "Release the pass while skating and add a second defender.",
    ],
    steps: [
      {
        title: ["Puck an der Bande halten", "Hold at the boards"],
        notes: [
          "Mit dem Puck auf der Außenseite bleibt der Schläger für den Pass offen.",
          "Keep the puck outside with the blade open for the pass.",
        ],
        player: [42, 3],
        support: [49, 18],
        ball: [43, 3.3],
        route: ["pass", [43, 3.3], [50, 14.7], 8],
        flight: "ground",
        pieces: [["defence", [51, 11], "4"]],
      },
      {
        title: ["In den Slot lösen", "Release into the slot"],
        notes: [
          "Der zweite Angreifer löst sich, sobald der Verteidiger zur Bande schaut.",
          "The second attacker releases as the defender looks to the boards.",
        ],
        player: [45, 4.5],
        support: [49, 15.6],
        ball: [50, 14.7],
        route: ["kick", [50, 14.7], [56.65, 15.25]],
        flight: "ground",
        pieces: [["defence", [51.5, 12.4], "4"]],
      },
      {
        title: ["Direkt aufs Tor", "Shoot first time"],
        notes: [
          "Schläger flach und Gewicht nach vorn. Den Nachschuss einplanen.",
          "Keep the blade down with weight forward. Follow up for the rebound.",
        ],
        player: [49, 6],
        support: [51.7, 14],
        ball: [56.65, 15.25],
        pieces: [["defence", [52, 12], "4"]],
      },
    ],
  },
  basketball: {
    title: ["Pick and Roll über die Mitte", "Middle pick and roll"],
    goal: [
      "Den Block eng nutzen und den freien Weg zum Korb lesen.",
      "Use the screen tightly and read the open lane to the basket.",
    ],
    pitch: "half",
    category: "attack",
    marks: [],
    players: ["Zwei Angreifer, ein Verteidiger", "Two attackers and one defender"],
    equipment: ["Basketball und Korb", "Basketball and hoop"],
    progress: [
      "Zweite Verteidigung ergänzen. Die ballführende Person entscheidet zwischen Pass und eigenem Abschluss.",
      "Add a second defender. The ball handler reads the pass or drives to finish.",
    ],
    steps: [
      {
        title: ["Block stellen", "Set the screen"],
        notes: [
          "Still stehen, bevor der Dribbler die Schulter am Block vorbeiführt.",
          "Set your feet before the dribbler comes shoulder to shoulder.",
        ],
        player: [16, 9.4],
        support: [18.4, 8.3],
        ball: [16.5, 9],
        route: ["run", [16, 9.4], [21, 6.3], -24],
        flight: "ground",
        pieces: [["defence", [17.5, 8.8], "4"]],
      },
      {
        title: ["Zum Korb abrollen", "Roll to the basket"],
        notes: [
          "Der Blocksteller öffnet zur ballführenden Person. Der Pass kommt vor die Laufbewegung.",
          "The screener opens to the ball. Lead the roller with the pass.",
        ],
        player: [21, 6.3],
        support: [20, 9.3],
        ball: [21.4, 6.6],
        route: ["pass", [21.4, 6.6], [24.5, 8.1], -21],
        flight: "pass",
        pieces: [["defence", [21.85, 8.2], "4"]],
      },
      {
        title: ["Den Pass am Ring fangen", "Catch near the rim"],
        notes: [
          "Den Ball mit beiden Händen sichern und mit einem kurzen Schritt zum Ring abschließen.",
          "Catch with both hands and finish off a short step.",
        ],
        player: [22, 6.2],
        support: [24, 8.5],
        ball: [24.5, 8.1],
        route: ["kick", [24.5, 8.1], [26.425, 7.5], -18],
        flight: "kick",
        pieces: [["defence", [22.5, 8], "4"]],
      },
      {
        title: ["Am Brett abschließen", "Finish off the glass"],
        notes: [
          "Zuerst kontrolliert am Brett abschließen. Danach die Wurfhand wechseln.",
          "Finish softly off the glass. Switch finishing hands on the next rep.",
        ],
        player: [22.6, 6.1],
        support: [25, 8.15],
        ball: [26.425, 7.5],
        pieces: [["defence", [23.8, 8.6], "4"]],
      },
    ],
  },
  handball: {
    title: ["Kreuzung mit Kreisanspiel", "Cross and feed the pivot"],
    goal: ["Nach der Kreuzung die Lücke am Kreis öffnen.", "Open a gap at the six-metre line after the crossing."],
    pitch: "half",
    category: "attack",
    marks: [],
    players: ["Rückraum zu zweit, Kreis und Abwehr", "Two backs, pivot and defender"],
    equipment: ["Handbälle und Tor", "Handballs and goal"],
    progress: [
      "Die Abwehr darf die Übergabe am Kreis selbst entscheiden.",
      "Let the defence choose how to hand off at the six-metre line.",
    ],
    steps: [
      {
        title: ["Rückraum läuft kreuz", "Backs cross"],
        notes: ["Den Ball bis zur deutlichen Bindung mitnehmen.", "Keep the ball until the defender commits."],
        player: [26.5, 4.8],
        support: [32, 12.5],
        ball: [27, 5],
        route: ["run", [26.5, 4.8], [30.5, 8.5], -23],
        flight: "ground",
        pieces: [["defence", [33, 8.6], "4"]],
      },
      {
        title: ["An den Kreis spielen", "Feed the pivot"],
        notes: [
          "Der Kreis zeigt die Hand erst, wenn der Passweg frei ist.",
          "The pivot shows a hand once the passing lane opens.",
        ],
        player: [30.5, 8.5],
        support: [33.25, 10.7],
        ball: [31, 8.7],
        route: ["pass", [31, 8.7], [33.5, 10.55]],
        flight: "pass",
        pieces: [["defence", [33.2, 8.8], "4"]],
      },
      {
        title: ["Direkt drehen und werfen", "Turn and throw"],
        notes: [
          "Den Wurf mit Blick auf den langen Winkel vorbereiten.",
          "Set up the shot with an eye on the far corner.",
        ],
        player: [31, 8.7],
        support: [33.2, 11],
        ball: [33.5, 10.55],
        route: ["kick", [33.5, 10.55], [40.5, 10.4]],
        flight: "kick",
        pieces: [["defence", [33, 9], "4"]],
      },
      {
        title: ["Im langen Eck abschließen", "Finish in the far corner"],
        notes: [
          "Der Ball passiert die Torlinie zwischen den Pfosten.",
          "The ball crosses the goal line between the posts.",
        ],
        player: [31.4, 8.2],
        support: [33.4, 10.8],
        ball: [40.5, 10.4],
        pieces: [["defence", [33.9, 9], "4"]],
      },
    ],
  },
  volleyball: {
    title: ["Annahme in den Schnellangriff", "Receive to a quick attack"],
    goal: [
      "Aus einer guten Annahme den ersten Angriff über die Mitte vorbereiten.",
      "Use a clean reception to set up a quick first attack through the middle.",
    ],
    pitch: "full",
    category: "drill",
    marks: [],
    players: ["Annahme, Zuspiel, Mitte und Block", "Receiver, setter, middle and blocker"],
    equipment: ["Netz und Volleybälle", "Net and volleyballs"],
    progress: [
      "Die Aufschlagrichtung wechseln und eine zweite Angriffsoption freigeben.",
      "Vary the serve direction and make a second attack option available.",
    ],
    steps: [
      {
        title: ["Annahme in die Zuspielzone", "Receive to the setter"],
        notes: [
          "Die Plattform ruhig halten und in Kopfhöhe zum Zuspieler zielen.",
          "Keep the platform steady and aim around head height at the setter.",
        ],
        player: [3.5, 6.6],
        support: [7.65, 3.25],
        ball: [3.85, 6.25],
        route: ["pass", [3.85, 6.25], [7.9, 3.8]],
        flight: "pass",
        pieces: [["defence", [9.55, 4.7], "4"]],
      },
      {
        title: ["Kurzer Ball über die Mitte", "Set the middle quick"],
        notes: [
          "Die Mitte startet kurz vor dem Zuspiel und bleibt seitlich offen.",
          "The middle starts just before the set and stays open to the side.",
        ],
        player: [7.15, 5.6],
        support: [7.65, 3.5],
        ball: [7.9, 3.8],
        route: ["kick", [7.9, 3.8], [15.45, 6.8], -50],
        flight: "kick",
        pieces: [["defence", [9.55, 4.2], "4"]],
      },
      {
        title: ["Hinter den Block spielen", "Hit behind the block"],
        notes: [
          "Die offene Fläche lesen und den Ball tief in die Feldhälfte schlagen.",
          "Read the open space and hit deep into the court.",
        ],
        player: [8.1, 5.15],
        support: [7.4, 3.3],
        ball: [15.45, 6.8],
        pieces: [["defence", [9.7, 4.45], "4"]],
      },
    ],
  },
  tennis: {
    title: ["Aufschlag nach außen", "Wide serve and first ball"],
    goal: ["Den Platz mit einem Außenaufschlag öffnen.", "Open up the court with a wide serve."],
    pitch: "doubles",
    category: "set-piece",
    marks: [["target", [17.15, 1.82]]],
    players: ["Aufschläger und Rückschläger", "Server and returner"],
    equipment: ["Korb mit Bällen und zwei Zielmarken", "Ball basket and two targets"],
    progress: [
      "Nach dem Aufschlag auch einen tiefen Rückschlag in die Mitte einspielen lassen.",
      "Add a deep return through the middle after the serve.",
    ],
    steps: [
      {
        title: ["Nach außen aufschlagen", "Serve wide"],
        notes: [
          "Das gegenüberliegende Aufschlagfeld seitlich anvisieren.",
          "Aim towards the outside edge of the diagonal service box.",
        ],
        player: [-0.65, 8],
        support: [24.5, 2.65],
        ball: [-0.34, 7.85],
        route: ["kick", [-0.34, 7.85], [17.4, 2.25], -28],
        flight: "kick",
        pieces: [],
      },
      {
        title: ["Spielmitte zurückgewinnen", "Recover to the middle"],
        notes: [
          "Nach der Landung mit kleinen Schritten in die Ausgangsposition zurück.",
          "Recover towards the middle with small steps after landing.",
        ],
        player: [0.4, 5.8],
        support: [23.5, 2.25],
        ball: [17.4, 2.25],
        route: ["pass", [17.4, 2.25], [4.2, 7.9], 14],
        flight: "pass",
        pieces: [],
      },
      {
        title: ["In den freien Raum spielen", "Play into open court"],
        notes: [
          "Den Rückschlag zuerst lesen, dann die offene Seite anspielen.",
          "Read the return before attacking the open side.",
        ],
        player: [1.9, 7.7],
        support: [22.9, 4.95],
        ball: [4.2, 7.9],
        pieces: [],
      },
    ],
  },
  "table-tennis": {
    title: ["Kurzer Aufschlag, dritter Ball", "Short serve and third ball"],
    goal: [
      "Einen langen Rückschlag provozieren und mit Topspin eröffnen.",
      "Draw a long return and open up with topspin.",
    ],
    pitch: "full",
    category: "set-piece",
    marks: [],
    players: ["Zwei am Tisch", "Two at the table"],
    equipment: ["Tisch, Netz und Bälle", "Table, net and balls"],
    progress: [
      "Kurz oder lang variieren. Die aufschlagende Person entscheidet nach der Länge.",
      "Vary short and long returns. The server reads the length.",
    ],
    steps: [
      {
        title: ["Kurz aufschlagen", "Serve short"],
        notes: ["Die erste Tischberührung nah am Netz suchen.", "Aim for the first bounce near the net."],
        player: [-0.235, 1.02],
        support: [2.945, 0.48],
        ball: [0.04, 1.04],
        route: ["kick", [0.04, 1.04], [1.91, 0.57], -12],
        flight: "pass",
        pieces: [],
      },
      {
        title: ["Den Schupf lesen", "Read the push"],
        notes: [
          "Zurück in die neutrale Stellung und auf die Länge achten.",
          "Recover to neutral and watch the ball's length.",
        ],
        player: [-0.23, 0.84],
        support: [2.92, 0.55],
        ball: [1.91, 0.57],
        route: ["pass", [1.91, 0.57], [0.49, 1.03], 17],
        flight: "pass",
        pieces: [],
      },
      {
        title: ["Mit Topspin eröffnen", "Open with topspin"],
        notes: ["Bei einem langen Schupf vor dem Körper treffen.", "Meet a long push out in front."],
        player: [-0.235, 1.05],
        support: [2.95, 0.78],
        ball: [0.49, 1.03],
        pieces: [],
      },
    ],
  },
  badminton: {
    title: ["Kurzer Aufschlag, langer Rückraum", "Short serve and deep rear court"],
    goal: [
      "Nach einem kurzen Aufschlag den Rückraum mit dem dritten Schlag treffen.",
      "After a short serve, find the rear court with the third stroke.",
    ],
    pitch: "doubles",
    category: "drill",
    marks: [],
    players: ["Zwei im Aufschlagfeld", "Two on the service court"],
    equipment: ["Netz, Schläger, Federbälle", "Net, rackets and shuttles"],
    progress: ["Annahme zwischen Netzdrop und Lift wechseln lassen.", "Alternate between a net return and a lift."],
    steps: [
      {
        title: ["Kurz diagonal aufschlagen", "Serve short cross-court"],
        notes: ["Den Federball knapp über die Netzkante spielen.", "Send the shuttle just above the tape."],
        player: [4.05, 4.6],
        support: [9.45, 1.6],
        ball: [4.45, 4.35],
        route: ["kick", [4.45, 4.35], [9.05, 1.95], -27],
        flight: "pass",
        pieces: [],
      },
      {
        title: ["Den Netzball aufnehmen", "Take the net return"],
        notes: ["Den Schläger früh vor den Körper bringen.", "Bring the racket out in front early."],
        player: [5.4, 3.55],
        support: [9.35, 1.88],
        ball: [9.05, 1.95],
        route: ["pass", [9.05, 1.95], [5.85, 3.35], -13],
        flight: "pass",
        pieces: [],
      },
      {
        title: ["Bis zur Grundlinie schieben", "Lift to the rear line"],
        notes: [
          "Den Federball vor dem Körper treffen und aus dem Feldzentrum lösen.",
          "Contact the shuttle in front and recover towards the centre.",
        ],
        player: [5.45, 3.55],
        support: [9.7, 2.25],
        ball: [5.85, 3.35],
        route: ["kick", [5.85, 3.35], [12.85, 1.27], -34],
        flight: "kick",
        pieces: [],
      },
      {
        title: ["Den hinteren Winkel treffen", "Find the back corner"],
        notes: [
          "Zielt knapp vor die Grundlinie und rückt wieder in die Mitte.",
          "Aim just inside the baseline and recover to the centre.",
        ],
        player: [5, 3.6],
        support: [11.6, 1.9],
        ball: [12.85, 1.27],
        pieces: [],
      },
    ],
  },
  "field-hockey": {
    title: ["Kurze Ecke mit Ableger", "Slip pass at the penalty corner"],
    goal: [
      "Den ersten Schuss antäuschen und den Ball seitlich zum Abschluss legen.",
      "Show the initial shot and slip the ball sideways to finish.",
    ],
    pitch: "zone",
    category: "set-piece",
    marks: [],
    players: ["Hereingeber, Stopper, Abschluss und Abwehr", "Injector, stopper, finisher and defence"],
    equipment: ["Bälle, Tor und Schutzausrüstung", "Balls, goal and protective equipment"],
    progress: [
      "Läufer auf zwei Startpositionen wechseln und den freien Schussweg lesen.",
      "Vary the runner's starting position and read the open shooting lane.",
    ],
    steps: [
      {
        title: ["Hart auf den Stopper geben", "Inject to the stopper"],
        notes: ["Den Ball flach an die Schusskreislinie geben.", "Keep the injection flat to the edge of the circle."],
        player: [92.75, 38.9],
        support: [74.9, 26.9],
        ball: [91.4, 39.33],
        route: ["pass", [91.4, 39.33], [75.9, 27.35]],
        flight: "ground",
        pieces: [
          ["defence", [87.3, 28.2], "4"],
          ["attack", [76.8, 19.9], "9"],
        ],
      },
      {
        title: ["Nach links ablegen", "Slip to the left"],
        notes: [
          "Erst nach der kontrollierten Annahme den Ableger spielen.",
          "Control the injection before playing the slip pass.",
        ],
        player: [88.8, 36],
        support: [75.2, 27.55],
        ball: [75.9, 27.35],
        route: ["pass", [75.9, 27.35], [79.1, 22.5]],
        flight: "ground",
        pieces: [
          ["defence", [83.7, 27.6], "4"],
          ["attack", [78.5, 21.7], "9"],
        ],
      },
      {
        title: ["Den flachen Abschluss suchen", "Finish low"],
        notes: [
          "Mit kontrollierter Schlägerführung auf die offene Torecke zielen.",
          "Keep the stick under control and aim for the open corner.",
        ],
        player: [88.6, 33.9],
        support: [77.4, 27.3],
        ball: [79.1, 22.5],
        route: ["kick", [79.1, 22.5], [92, 26.9]],
        flight: "ground",
        pieces: [
          ["defence", [83.2, 26.8], "4"],
          ["attack", [78.7, 21.25], "9"],
        ],
      },
      {
        title: ["Zwischen die Pfosten", "Between the posts"],
        notes: [
          "Der flache Ball geht aus dem Schusskreis direkt ins Tor.",
          "The low shot comes from inside the circle and goes straight in.",
        ],
        player: [89.4, 33.15],
        support: [78.8, 26.8],
        ball: [92, 26.9],
        pieces: [
          ["defence", [84.1, 26.85], "4"],
          ["attack", [81, 21.45], "9"],
        ],
      },
    ],
  },
  futsal: {
    title: ["Drehung am Pivot", "Pivot turn"],
    goal: [
      "Den Pivot mit dem Rücken zum Tor anspielen und mit einem dritten Laufweg lösen.",
      "Feed the pivot with their back to goal and release a third-player run.",
    ],
    pitch: "half",
    category: "attack",
    marks: [["mannequin", [33, 10.8]]],
    players: ["Pivot, Flügel, Zuspieler und ein Verteidiger", "Pivot, winger, feeder and a defender"],
    equipment: ["Futsalball und Tor", "Futsal ball and goal"],
    progress: [
      "Ansagen entfernen. Der Pivot liest selbst, ob er dreht oder ablegt.",
      "Remove calls. The pivot reads whether to turn or lay the ball off.",
    ],
    steps: [
      {
        title: ["Pivot flach anspielen", "Feed the pivot along the floor"],
        notes: ["Das Zuspiel in den gegnerfernen Fuß spielen.", "Feed the foot furthest from the defender."],
        player: [23, 14.4],
        support: [33.2, 8.5],
        ball: [23.5, 14],
        route: ["pass", [23.5, 14], [32.8, 8.85]],
        flight: "ground",
        pieces: [["defence", [34.4, 8.2], "4"]],
      },
      {
        title: ["Ball schützen", "Shield the ball"],
        notes: [
          "Die Sohle auf den Ball, Kopf hoch und den Lauf des Flügels wahrnehmen.",
          "Use the sole to stop the ball, head up to see the winger.",
        ],
        player: [28.1, 14.7],
        support: [33.2, 8.5],
        ball: [32.8, 8.85],
        route: ["pass", [32.8, 8.85], [35, 13]],
        flight: "ground",
        pieces: [["defence", [34.3, 8.5], "4"]],
      },
      {
        title: ["In den freien Fuß legen", "Lay off to the free foot"],
        notes: [
          "Zwei Kontakte: annehmen und ins lange Eck abschließen.",
          "Take two touches: control and finish into the far corner.",
        ],
        player: [34.4, 13.6],
        support: [33.25, 8.4],
        ball: [35, 13],
        route: ["kick", [35, 13], [40.55, 9.03]],
        flight: "ground",
        pieces: [["defence", [34.7, 9.4], "4"]],
      },
      {
        title: ["Ins lange Eck abschließen", "Finish in the far corner"],
        notes: ["Der Flügel übernimmt den Ball und schließt flach ab.", "The winger takes the ball and finishes low."],
        player: [34.8, 13.1],
        support: [33.6, 8.25],
        ball: [40.55, 9.03],
        pieces: [["defence", [35.3, 9.6], "4"]],
      },
    ],
  },
  "american-football": {
    title: ["Slant und Flat", "Slant and flat"],
    goal: [
      "Nach dem Snap lesen, wie der äußere Verteidiger auf beide Routen reagiert.",
      "Read how the outside defender reacts to both routes after the snap.",
    ],
    pitch: "full",
    category: "attack",
    marks: [
      ["snap", [40, 26.5]],
      ["first-down", [50, 48.5]],
      ["line", [40, 0], "Scrimmage"],
    ],
    players: [
      "Quarterback, Center, zwei Receiver und drei Verteidiger",
      "Quarterback, centre, two receivers and three defenders",
    ],
    equipment: ["Football und zwei Trikotfarben", "Football and two jersey colours"],
    progress: [
      "Die Defense zwischen Manndeckung und Zone wechseln lassen. Der Quarterback hält den Blick erst in der Mitte.",
      "Alternate man and zone coverage. The quarterback starts by looking down the middle.",
    ],
    steps: [
      {
        title: ["Snap und Aufstellung", "Snap and set-up"],
        notes: [
          "Der Center startet den Spielzug, der Quarterback geht zurück. Der äußere Receiver setzt zum Slant an.",
          "The centre snaps, the quarterback drops and the outside receiver starts their slant.",
        ],
        player: [34, 26.5],
        support: [39.5, 12],
        ball: [40, 26.5],
        route: ["pass", [40, 26.5], [32, 26.5]],
        flight: "ground",
        pieces: [
          ["attack", [39.5, 33], "2"],
          ["defence", [48, 11], "21"],
          ["defence", [61, 26.5], "52"],
        ],
      },
      {
        title: ["Slant und Flat kreuzen die Zonen", "Slant and flat stretch the zone"],
        notes: [
          "Der Slant bricht nach innen, die kurze Flat-Route zieht den äußeren Verteidiger zur Seitenlinie.",
          "The slant breaks inside as the flat draws the outside defender towards the sideline.",
        ],
        player: [31, 26.5],
        support: [59.3, 20.55],
        ball: [32, 26.5],
        route: ["pass", [32, 26.5], [65.5, 22], -32],
        flight: "pass",
        pieces: [
          ["attack", [51, 42], "2"],
          ["defence", [58, 17], "21"],
          ["defence", [61, 27], "52"],
        ],
      },
      {
        title: ["Den Ball im Lauf fangen", "Catch on the move"],
        notes: [
          "Den Pass aus der Pocket vor den Receiver legen. Der zweite Receiver bleibt anspielbar.",
          "Lead the receiver from the pocket. The second receiver stays available underneath.",
        ],
        player: [31, 26.5],
        support: [66, 22.8],
        ball: [65.5, 22],
        pieces: [
          ["attack", [69, 47], "2"],
          ["defence", [64, 20], "21"],
          ["defence", [63, 27.5], "52"],
        ],
      },
    ],
  },
};

export function sportCoachPresets(sport: Exclude<CoachSport, "rugby">, locale: CoachLocale): CoachPlay[] {
  const entry = presets[sport];
  return (Array.isArray(entry) ? entry : ([entry] as readonly Preset[])).map(spec =>
    sportCoachPreset(sport, spec, locale),
  );
}

function sportCoachPreset(sport: Exclude<CoachSport, "rugby">, spec: Preset, locale: CoachLocale): CoachPlay {
  const t = (value: Copy) => localized(value, locale);
  const { field, project } = coachFieldLayout(sport, spec.pitch);
  const place = (id: string, kind: CoachKind, point: Point, label = ""): CoachPiece => {
    const [x, y] = project(point);
    return { id, kind, x, y, label };
  };
  const fixed = spec.marks.map(([kind, point, label], index) => place("mark-" + index, kind, point, label));
  if (sport === "american-football") {
    const scrimmage = fixed.find(piece => piece.kind === "line");
    if (scrimmage) Object.assign(scrimmage, { x2: scrimmage.x, y2: project([0, field.width])[1], tone: "sky" });
  }
  const ballSpeed = sport === "ice-hockey" ? 1.45 : 2.15;
  return {
    ...makeCoachPlay(locale, sport),
    title: t(spec.title),
    description: t(spec.goal),
    pitch: spec.pitch,
    category: spec.category,
    plan: {
      objective: t(spec.goal),
      players: t(spec.players),
      equipment: t(spec.equipment),
      progression: t(spec.progress),
      minutes: 12,
    },
    frames: spec.steps.map((step, index) => {
      const items = [
        ...fixed,
        place("player", "attack", step.player, sport === "american-football" ? "12" : "7"),
        place("support", "attack", step.support, sport === "american-football" ? "81" : "10"),
        ...step.pieces.map(([kind, point, label], extra) => place("extra-" + extra, kind, point, label)),
        place("ball", "ball", step.ball),
      ];
      if (step.route) {
        const [kind, from, to, curve] = step.route;
        const [x2, y2] = project(to);
        items.push({ ...place("route-" + index, kind, from), x2, y2, curve });
      }
      return {
        id: index === 0 ? "setup" : "step-" + index,
        title: t(step.title),
        notes: t(step.notes),
        seconds: ballSpeed,
        hold: 0.6,
        transition: "smooth",
        ballFlight: step.flight,
        items,
      };
    }),
  };
}
