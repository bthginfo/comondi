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

/**
 * More starting points beside sport-presets.ts, so every sport opens with three living examples. Written in metres (yards
 * on the American football field): `team` says where everyone stands, `at` who has moved in a later phase, `go` who gets
 * an arrow to the place in the next phase and how far it bends.
 */
type Copy = readonly [de: string, en: string];
type Step = {
  title: Copy;
  notes: Copy;
  at?: Readonly<Record<string, FieldPoint>>;
  go?: Readonly<Record<string, number>>;
  /** How the ball travels from here. */
  flight?: Exclude<CoachBallFlight, "auto">;
  /** A shot instead of a pass. */
  shot?: boolean;
  seconds?: number;
};
type Drill = {
  title: Copy;
  goal: Copy;
  pitch: CoachPitch;
  category: CoachPlay["category"];
  players: Copy;
  equipment: Copy;
  progress: Copy;
  marks?: readonly (readonly [CoachKind, FieldPoint, string?])[];
  team: Readonly<Record<string, readonly [kind: "attack" | "defence" | "ball", label: string, place: FieldPoint]>>;
  steps: readonly Step[];
};

const drills: Partial<Record<CoachSport, readonly Drill[]>> = {
  football: [
    {
      title: ["Kurze Ecke mit Rückpass", "Short corner and lay-off"],
      goal: [
        "Einen Verteidiger aus dem Strafraum locken und aus besserem Winkel flanken.",
        "Draw a defender out of the box and cross from a better angle.",
      ],
      pitch: "penalty-area",
      category: "set-piece",
      players: ["Fünf Angreifer, drei Verteidiger, Torwart", "Five attackers, three defenders, goalkeeper"],
      equipment: ["Bälle, Tor und Eckfahne", "Balls, goal and corner flag"],
      progress: [
        "Bleibt der Verteidiger im Strafraum, dribbelt die 7 selbst bis zur Grundlinie.",
        "If the defender stays in the box, the 7 dribbles to the byline.",
      ],
      team: {
        taker: ["attack", "11", [104.6, 1.1]],
        short: ["attack", "7", [97.5, 6]],
        edge: ["attack", "8", [86.5, 15]],
        near: ["attack", "9", [95, 29]],
        far: ["attack", "4", [90.5, 41]],
        cover: ["defence", "2", [97, 15.5]],
        first: ["defence", "3", [99.5, 30.5]],
        second: ["defence", "5", [98.5, 37]],
        keeper: ["defence", "1", [103.6, 34]],
        ball: ["ball", "", [104.1, 1.5]],
      },
      steps: [
        {
          title: ["Kurz ausführen", "Play it short"],
          notes: [
            "Die 7 kommt dem Ball entgegen. So muss ein Verteidiger den Strafraum verlassen.",
            "The 7 comes towards the ball, so a defender has to leave the box.",
          ],
          go: { ball: 0, cover: 0 },
          flight: "ground",
        },
        {
          title: ["Herauslocken und ablegen", "Draw out and lay off"],
          notes: [
            "Den Verteidiger herankommen lassen, dann flach auf die 8 am Strafraumeck.",
            "Let the defender come close, then lay it off to the 8 at the corner of the box.",
          ],
          at: { ball: [97, 6.6], cover: [96.2, 9.4], taker: [102.5, 3.5], edge: [87, 14] },
          go: { ball: 0 },
          flight: "ground",
        },
        {
          title: ["Auf den zweiten Pfosten", "Cross to the far post"],
          notes: [
            "Die 9 läuft kurz, die 4 startet spät in den freien Raum am zweiten Pfosten.",
            "The 9 runs near, the 4 arrives late in the space at the far post.",
          ],
          at: { ball: [87.7, 14.4], cover: [92, 11.5] },
          go: { ball: 34, near: -14, far: 16 },
          flight: "kick",
        },
        {
          title: ["Zurück in die Mitte köpfen", "Head it back across"],
          notes: [
            "Der Torwart verschiebt mit der Flanke. Der Kopfball geht gegen seine Laufrichtung.",
            "The keeper moves with the cross. Head the ball against that movement.",
          ],
          at: {
            ball: [100.2, 39.8],
            near: [100, 32],
            far: [99.7, 40.4],
            first: [101, 31.5],
            second: [101, 37.6],
            keeper: [104, 36.4],
            edge: [89, 18],
          },
          go: { ball: 0 },
          flight: "pass",
          shot: true,
          seconds: 1.2,
        },
        {
          title: ["Tor", "Goal"],
          notes: ["Die 9 bleibt für den Abpraller am kurzen Pfosten.", "The 9 stays at the near post for the rebound."],
          at: { ball: [106.1, 32.2], keeper: [104.2, 34.9] },
        },
      ],
    },
  ],
  "ice-hockey": [
    {
      title: ["Bully im Angriffsdrittel", "Offensive-zone face-off"],
      goal: [
        "Den Puck am Bully zurückgewinnen und durch den Verkehr aufs Tor bringen.",
        "Win the draw back and get the puck through traffic.",
      ],
      pitch: "zone",
      category: "set-piece",
      players: ["Center, zwei Flügel, zwei Verteidiger", "Centre, two wingers, two defenders"],
      equipment: ["Pucks, Tor", "Pucks and goal"],
      progress: [
        "Stellt der Gegner die Schusslinie zu, legt die 5 quer auf den zweiten Verteidiger.",
        "If the shooting lane closes, the 5 slides the puck across to the other point.",
      ],
      marks: [["faceoff", [50, 22]]],
      team: {
        centre: ["attack", "19", [48.8, 22]],
        wing: ["attack", "8", [48.9, 15.6]],
        board: ["attack", "17", [48.9, 26.6]],
        point: ["attack", "5", [40.6, 21]],
        other: ["attack", "6", [40.6, 9]],
        rival: ["defence", "11", [51.2, 22]],
        check: ["defence", "14", [50.6, 15.8]],
        keeper: ["defence", "1", [55.1, 15.4]],
        ball: ["ball", "", [50, 22]],
      },
      steps: [
        {
          title: ["Bully zurückgewinnen", "Win it back"],
          notes: [
            "Tief stehen, den Schläger des Gegners anheben und den Puck zum Verteidiger ziehen.",
            "Stay low, lift the rival's stick and pull the puck back to the point.",
          ],
          go: { ball: 10 },
          flight: "ground",
          seconds: 1.1,
        },
        {
          title: ["Sicht nehmen", "Take away the eyes"],
          notes: [
            "Die 8 löst sich sofort vor das Tor. Die 5 zieht mit dem Puck in die Mitte.",
            "The 8 goes straight to the net. The 5 walks the line to the middle.",
          ],
          at: { ball: [41.2, 20.6] },
          go: { wing: 18, point: 0, rival: 0 },
          flight: "ground",
          seconds: 1.7,
        },
        {
          title: ["Flach durch den Verkehr", "Low through traffic"],
          notes: [
            "Flach auf den Schläger der 8 schießen. Der Center fährt zum Nachschuss.",
            "Shoot low towards the 8's blade. The centre drives for the rebound.",
          ],
          at: {
            ball: [42.4, 15.6],
            point: [41.7, 15.9],
            wing: [53.8, 14.7],
            rival: [46.2, 17.6],
            check: [52.2, 12.8],
          },
          go: { ball: 0, centre: -12 },
          flight: "ground",
          shot: true,
          seconds: 1,
        },
        {
          title: ["Abfälschen oder nachsetzen", "Tip or rebound"],
          notes: [
            "Die Schläger bleiben auf dem Eis, bis abgepfiffen ist.",
            "Sticks stay on the ice until the whistle.",
          ],
          at: { ball: [56.6, 15.7], centre: [53.2, 18.2] },
        },
      ],
    },
    {
      title: ["Zwei gegen eins", "Two on one"],
      goal: [
        "Den Verteidiger binden und erst dann zwischen Schuss und Querpass entscheiden.",
        "Commit the defender before choosing the shot or the pass.",
      ],
      pitch: "half",
      category: "attack",
      players: ["Zwei Angreifer, ein Verteidiger, Torwart", "Two attackers, one defender, goalkeeper"],
      equipment: ["Pucks, Tor", "Pucks and goal"],
      progress: [
        "Ein zweiter Verteidiger startet von hinten und macht Zeitdruck.",
        "A second defender chases from behind and adds pressure.",
      ],
      team: {
        carrier: ["attack", "9", [34, 7]],
        mate: ["attack", "17", [33.5, 22.5]],
        back: ["defence", "4", [43.5, 14.5]],
        keeper: ["defence", "1", [54.8, 13.6]],
        ball: ["ball", "", [34.8, 7.6]],
      },
      steps: [
        {
          title: ["Mit Tempo ins Drittel", "Enter with speed"],
          notes: [
            "Breit bleiben. Die 17 fährt auf gleicher Höhe und hält den Schläger spielbereit.",
            "Stay wide. The 17 skates level with the stick ready.",
          ],
          go: { carrier: -14, mate: 14, back: 0 },
          flight: "ground",
          seconds: 1.8,
        },
        {
          title: ["Verteidiger lesen", "Read the defender"],
          notes: [
            "Nimmt er den Pass weg, schießen. Kommt er heraus, flach quer spielen.",
            "If he takes the pass away, shoot. If he steps up, slide it across.",
          ],
          at: {
            carrier: [47.4, 8.4],
            mate: [47.8, 20.6],
            back: [49.2, 12],
            ball: [48.2, 9],
            keeper: [55, 14.2],
          },
          go: { ball: 0, mate: 0 },
          flight: "ground",
          seconds: 1.2,
        },
        {
          title: ["Direkt verwerten", "One-timer"],
          notes: [
            "Die 17 schießt ohne Annahme, solange der Torwart noch verschiebt.",
            "The 17 shoots first time while the keeper is still sliding.",
          ],
          at: {
            mate: [51.6, 18.4],
            ball: [52.2, 17.9],
            back: [50.6, 14.6],
            keeper: [55.1, 15.3],
            carrier: [50.4, 9.8],
          },
          go: { ball: 0 },
          flight: "ground",
          shot: true,
          seconds: 0.9,
        },
        {
          title: ["Tor", "Goal"],
          notes: ["Beide bremsen vor dem Tor und bleiben am Puck.", "Both stop at the net and stay on the puck."],
          at: { ball: [56.6, 14.4], keeper: [55.2, 16.2] },
        },
      ],
    },
  ],
  basketball: [
    {
      title: ["Give and Go", "Give and go"],
      goal: [
        "Passen, den Verteidiger im Rücken schneiden und den Ball im Lauf zurückbekommen.",
        "Pass, cut behind the defender and get the ball back on the move.",
      ],
      pitch: "half",
      category: "attack",
      players: ["Zwei gegen zwei", "Two on two"],
      equipment: ["Basketball und Korb", "Basketball and hoop"],
      progress: [
        "Rückt der Verteidiger ab, bleibt die 1 draußen und nimmt den Wurf.",
        "If the defender sags off, the 1 stays out for the shot.",
      ],
      team: {
        guard: ["attack", "1", [17.4, 7.8]],
        wing: ["attack", "2", [20.6, 1.9]],
        one: ["defence", "4", [19, 7.4]],
        two: ["defence", "5", [21.8, 3.2]],
        ball: ["ball", "", [17.9, 7.4]],
      },
      steps: [
        {
          title: ["Auf den Flügel passen", "Pass to the wing"],
          notes: [
            "Die 2 löst sich mit einem Schritt zum Korb und kommt zurück an die Dreierlinie.",
            "The 2 steps to the basket and pops back out to the arc.",
          ],
          go: { ball: 0 },
          flight: "pass",
          seconds: 1.1,
        },
        {
          title: ["Im Rücken schneiden", "Cut behind"],
          notes: [
            "Sobald der Verteidiger zum Ball schaut, geht die 1 an ihm vorbei zum Korb.",
            "As soon as the defender looks at the ball, the 1 cuts past to the basket.",
          ],
          at: { ball: [21, 2.3], one: [19.4, 6.4], two: [21.7, 2.9] },
          go: { guard: 26 },
          seconds: 1.4,
        },
        {
          title: ["Bodenpass in den Lauf", "Bounce pass in stride"],
          notes: [
            "Der Pass kommt vor den Spieler, in die Hand auf der Korbseite.",
            "Lead the cutter towards the hand on the basket side.",
          ],
          at: { guard: [23.4, 6.9], one: [21.4, 7.4] },
          go: { ball: 0, guard: 0 },
          flight: "ground",
          seconds: 1,
        },
        {
          title: ["Korbleger", "Lay-up"],
          notes: ["Über das Brett abschließen, weg vom Verteidiger.", "Finish off the glass, away from the defender."],
          at: { guard: [25.3, 6.8], ball: [25.6, 7], one: [23.6, 7.6] },
          go: { ball: 0 },
          flight: "pass",
          shot: true,
          seconds: 0.8,
        },
        {
          title: ["Korb", "Basket"],
          notes: ["Danach sofort umschalten und den Ball aufnehmen.", "Then switch back and pick up the ball."],
          at: { ball: [26.42, 7.5] },
        },
      ],
    },
    {
      title: ["Einwurf unter dem Korb", "Baseline inbound"],
      goal: [
        "Aus der Box mit einem Block einen freien Wurf in der Ecke herausspielen.",
        "Use a screen out of the box set to free a shooter in the corner.",
      ],
      pitch: "half",
      category: "set-piece",
      players: ["Fünf Angreifer, drei Verteidiger", "Five attackers, three defenders"],
      equipment: ["Basketball und Korb", "Basketball and hoop"],
      progress: [
        "Hilft der Verteidiger in der Ecke, rollt die 5 frei zum Korb.",
        "If the defence helps in the corner, the 5 rolls free to the basket.",
      ],
      marks: [["inbound", [28.3, 4.4]]],
      team: {
        inbounder: ["attack", "3", [28.6, 4.4]],
        shooter: ["attack", "2", [25.4, 4.9]],
        big: ["attack", "5", [22.6, 4.9]],
        weak: ["attack", "4", [25.4, 10.1]],
        guard: ["attack", "1", [22.6, 10.1]],
        one: ["defence", "7", [26.1, 5.8]],
        two: ["defence", "8", [23.6, 5.9]],
        three: ["defence", "9", [26, 9.3]],
        ball: ["ball", "", [28.2, 4.4]],
      },
      steps: [
        {
          title: ["Aus der Box starten", "Start from the box"],
          notes: [
            "Der Einwerfer schlägt auf den Ball. Auf das Zeichen kommt die 5 zum Block.",
            "The inbounder slaps the ball. On the signal the 5 comes to screen.",
          ],
          go: { big: 0 },
          seconds: 1.1,
        },
        {
          title: ["Eng am Block vorbei", "Tight off the screen"],
          notes: [
            "Schulter an Schulter an der 5 vorbei in die Ecke laufen.",
            "Run shoulder to shoulder past the 5 into the corner.",
          ],
          at: { big: [24.6, 3.7], two: [24.6, 5] },
          go: { shooter: 0, guard: 0 },
          seconds: 1.1,
        },
        {
          title: ["Einwurf in die Ecke", "Inbound to the corner"],
          notes: [
            "Hände und Füße stehen schon zum Wurf, wenn der Ball kommt.",
            "Hands and feet are set before the ball arrives.",
          ],
          at: { shooter: [25.2, 1.1], guard: [18.2, 9], one: [25.4, 3.4] },
          go: { ball: 0 },
          flight: "pass",
          seconds: 0.9,
        },
        {
          title: ["Freier Wurf", "Open shot"],
          notes: ["Die 4 und die 5 gehen zum Rebound.", "The 4 and the 5 go for the rebound."],
          at: { ball: [25.5, 1.4], inbounder: [27.6, 5] },
          go: { ball: 0, big: 0 },
          flight: "kick",
          shot: true,
          seconds: 1.3,
        },
        {
          title: ["Korb", "Basket"],
          notes: ["Die 1 sichert nach hinten ab.", "The 1 stays back as safety."],
          at: { ball: [26.42, 7.5], big: [25.4, 5.9], weak: [25.6, 9] },
        },
      ],
    },
  ],
  handball: [
    {
      title: ["Tempogegenstoß", "Fast break"],
      goal: [
        "Nach dem Ballgewinn mit einem Pass über die Abwehr hinweg abschließen.",
        "Turn a save into a goal with one long pass.",
      ],
      pitch: "full",
      category: "attack",
      players: ["Torwart, ein Außen, ein Verteidiger", "Goalkeeper, one winger, one defender"],
      equipment: ["Handbälle und zwei Tore", "Handballs and two goals"],
      progress: [
        "Einen zweiten Läufer ergänzen. Der Torwart wählt den freien Mann.",
        "Add a second runner. The goalkeeper picks the free player.",
      ],
      team: {
        keeper: ["attack", "1", [2.2, 10]],
        wing: ["attack", "11", [8.6, 17.6]],
        back: ["defence", "4", [11.5, 14.6]],
        rival: ["defence", "16", [38.6, 10]],
        ball: ["ball", "", [2.8, 10.4]],
      },
      steps: [
        {
          title: ["Ball sicher, sofort los", "Ball safe, go"],
          notes: [
            "Der Außen startet mit dem Ballgewinn, nicht erst mit dem Pass.",
            "The winger leaves on the save, not on the pass.",
          ],
          go: { wing: -10, back: 0 },
          seconds: 1.6,
        },
        {
          title: ["Langer Ball in den Lauf", "Long ball in stride"],
          notes: [
            "Der Ball fliegt vor den Läufer. Er schaut über die Schulter und fängt im Lauf.",
            "Lead the runner. He looks over his shoulder and catches in stride.",
          ],
          at: { wing: [20.5, 17.2], back: [19.2, 13.8] },
          go: { ball: -40, wing: -8, back: 0 },
          flight: "kick",
          seconds: 1.8,
        },
        {
          title: ["Frei vor dem Tor", "Clear on goal"],
          notes: [
            "Ein Dribbling, dann vor dem Kreis abspringen und den Torwart ausgucken.",
            "One bounce, take off before the line and wait for the keeper.",
          ],
          at: { wing: [31.8, 14.6], ball: [32.4, 14.2], back: [28.6, 13], rival: [37.4, 10.8] },
          go: { ball: 0 },
          flight: "ground",
          shot: true,
          seconds: 0.9,
        },
        {
          title: ["Tor", "Goal"],
          notes: ["Danach zurück in die Abwehr.", "Then back on defence."],
          at: { ball: [40.5, 8.9], wing: [33.6, 13.4] },
        },
      ],
    },
    {
      title: ["Stoßen bis zum Außen", "Swing it to the wing"],
      goal: [
        "Mit parallelem Stoßen die Abwehr verschieben, bis der Außen frei ist.",
        "Shift the defence with parallel runs until the wing is open.",
      ],
      pitch: "half",
      category: "attack",
      players: ["Drei Rückraum, ein Außen, vier Abwehr", "Three backs, one winger, four defenders"],
      equipment: ["Handbälle und Tor", "Handballs and goal"],
      progress: [
        "Bleibt der Außenverteidiger beim Außen, wirft die 13 selbst.",
        "If the wide defender stays with the wing, the 13 takes the shot.",
      ],
      team: {
        left: ["attack", "9", [27, 4.4]],
        centre: ["attack", "10", [26.4, 9.4]],
        right: ["attack", "13", [26.8, 14.6]],
        wing: ["attack", "17", [33.6, 19.1]],
        two: ["defence", "2", [32.6, 6]],
        three: ["defence", "3", [32.2, 9.8]],
        four: ["defence", "4", [32.6, 13.6]],
        five: ["defence", "5", [34.2, 17]],
        keeper: ["defence", "16", [38.8, 10.6]],
        ball: ["ball", "", [27.6, 4.8]],
      },
      steps: [
        {
          title: ["Links anstoßen", "Start on the left"],
          notes: [
            "Mit Tempo auf die Lücke zwischen zwei Abwehrspieler stoßen und dann passen.",
            "Attack the gap between two defenders, then pass.",
          ],
          go: { ball: 0, centre: 0 },
          flight: "pass",
          seconds: 1.2,
        },
        {
          title: ["Weiter über die Mitte", "On through the middle"],
          notes: [
            "Jeder startet, bevor der Ball kommt. Die Abwehr bleibt in Bewegung.",
            "Everyone starts before the ball arrives. The defence keeps shifting.",
          ],
          at: { left: [28.2, 5.4], centre: [28.8, 11], ball: [29.2, 11.4], three: [31.8, 10.6], four: [32, 13] },
          go: { ball: 0, right: 0 },
          flight: "pass",
          seconds: 1.1,
        },
        {
          title: ["Zwei Verteidiger binden", "Draw two defenders"],
          notes: [
            "Die 13 geht torgefährlich zwischen 4 und 5. Rückt die 5 ein, ist der Außen frei.",
            "The 13 attacks between 4 and 5. When the 5 steps in, the wing is open.",
          ],
          at: { right: [30.2, 15.4], ball: [30.6, 15.7], four: [32, 14.4], five: [32.6, 16.4], keeper: [38.8, 11.4] },
          go: { ball: 0 },
          flight: "pass",
          seconds: 0.9,
        },
        {
          title: ["Aus dem Winkel springen", "Jump into the angle"],
          notes: [
            "Von außen in Richtung Siebenmeter springen. So wird der Winkel größer.",
            "Jump towards the seven-metre line to open up the angle.",
          ],
          at: { wing: [34.8, 17.9], ball: [35.2, 17.5] },
          go: { wing: 0, ball: 0 },
          flight: "ground",
          shot: true,
          seconds: 1,
        },
        {
          title: ["Ins lange Eck", "Far corner"],
          notes: [
            "Der Ball geht am Torwart vorbei ins lange Eck.",
            "The ball goes past the keeper into the far corner.",
          ],
          at: { wing: [36.2, 15.4], ball: [40.5, 9], keeper: [38.9, 12] },
        },
      ],
    },
  ],
  volleyball: [
    {
      title: ["Hoher Pass auf Außen", "High ball to the outside"],
      goal: [
        "Aus der Annahme sicher über Position vier angreifen.",
        "Attack from position four out of a controlled reception.",
      ],
      pitch: "full",
      category: "attack",
      players: ["Annahme, Zuspiel, Außen, zwei Blockspieler", "Receiver, setter, outside hitter, two blockers"],
      equipment: ["Netz und Volleybälle", "Net and volleyballs"],
      progress: [
        "Der Block darf frei wählen. Der Außen liest ihn und schlägt longline oder diagonal.",
        "The block chooses freely. The hitter reads it and goes line or cross.",
      ],
      team: {
        receiver: ["attack", "7", [2.8, 4.6]],
        setter: ["attack", "1", [7.6, 6.4]],
        hitter: ["attack", "9", [4.4, 1.2]],
        middle: ["defence", "3", [9.8, 4.8]],
        wide: ["defence", "2", [9.8, 2.4]],
        digger: ["defence", "6", [15.6, 4.6]],
        ball: ["ball", "", [3.2, 4.5]],
      },
      steps: [
        {
          title: ["Annahme in die Zuspielzone", "Receive to the setter"],
          notes: [
            "Ruhige Arme, der Ball fliegt hoch und einen Meter vom Netz entfernt.",
            "Quiet arms. The ball travels high and a metre off the net.",
          ],
          go: { ball: 0, hitter: 0 },
          flight: "kick",
          seconds: 1.5,
        },
        {
          title: ["Hoch nach außen", "High to the outside"],
          notes: [
            "Der Pass kommt bis zur Antenne. Die 9 läuft von außen schräg an.",
            "The set reaches the antenna. The 9 approaches at an angle from outside.",
          ],
          at: { ball: [8, 5.8], setter: [7.8, 6], hitter: [4.2, 0.7] },
          go: { ball: 0, hitter: 16, middle: 0 },
          flight: "kick",
          seconds: 1.6,
        },
        {
          title: ["Diagonal am Block vorbei", "Cross past the block"],
          notes: [
            "Steht der Block außen, geht der Ball in die lange Diagonale.",
            "When the block takes the line, hit the long cross-court.",
          ],
          at: { ball: [8.4, 1.4], hitter: [7.8, 1.3], middle: [9.7, 2.6], wide: [9.7, 1.5], digger: [14.8, 5.4] },
          go: { ball: 0 },
          flight: "ground",
          shot: true,
          seconds: 0.8,
        },
        {
          title: ["Punkt", "Point"],
          notes: ["Nach der Landung zurück in die Feldabwehr.", "Land, then drop back into defence."],
          at: { ball: [16.3, 7.6], hitter: [7.4, 1.8] },
        },
      ],
    },
    {
      title: ["Doppelblock und Abwehr", "Double block and dig"],
      goal: [
        "Den Block schließen und die Feldabwehr dahinter ordnen.",
        "Close the block and organise the defence behind it.",
      ],
      pitch: "full",
      category: "defence",
      players: ["Zwei Block, drei Feldabwehr, zwei Angreifer", "Two blockers, three diggers, two attackers"],
      equipment: ["Netz und Volleybälle", "Net and volleyballs"],
      progress: [
        "Der Angriff darf auch über den Block lobben. Die 1 rückt dann vor.",
        "The hitter may tip over the block. The 1 then moves up.",
      ],
      team: {
        middle: ["attack", "3", [8.2, 4.6]],
        wide: ["attack", "2", [8.2, 7]],
        cross: ["attack", "5", [3.6, 2]],
        deep: ["attack", "6", [1.6, 4.6]],
        line: ["attack", "1", [4.2, 7.6]],
        feeder: ["defence", "10", [10, 3.6]],
        rival: ["defence", "4", [13.4, 8.2]],
        ball: ["ball", "", [10.3, 3.8]],
      },
      steps: [
        {
          title: ["Zuspiel lesen", "Read the set"],
          notes: [
            "Blick auf die Hände des Zuspielers. Der Block startet mit dem Pass.",
            "Watch the setter's hands. The block moves with the set.",
          ],
          go: { ball: 0, middle: 0, rival: 0 },
          flight: "kick",
          seconds: 1.6,
        },
        {
          title: ["Block schließen", "Close the block"],
          notes: [
            "Die 3 schließt zur 2 auf. Die Hände gehen über das Netz, die 5 deckt die Diagonale.",
            "The 3 closes to the 2. Hands reach over the net, the 5 covers the cross.",
          ],
          at: {
            ball: [9.7, 7.8],
            middle: [8.3, 6.8],
            wide: [8.3, 7.9],
            rival: [10.2, 7.9],
            cross: [3.4, 1.6],
            deep: [1.8, 3.8],
            line: [3.2, 8],
          },
          go: { ball: 0 },
          flight: "ground",
          shot: true,
          seconds: 0.8,
        },
        {
          title: ["Tief abwehren", "Dig low"],
          notes: [
            "Der Ball kommt am Block vorbei. Tief stehen und hoch in die Feldmitte abwehren.",
            "The ball gets past the block. Stay low and dig it high to the middle.",
          ],
          at: { ball: [3.7, 2], wide: [7.9, 7.4], middle: [7.9, 5.8] },
          go: { ball: 0 },
          flight: "kick",
          seconds: 1.5,
        },
        {
          title: ["Gegenangriff vorbereiten", "Prepare the counter"],
          notes: [
            "Der freie Spieler stellt zu, alle anderen lösen sich vom Netz.",
            "The free player sets, everyone else backs off the net.",
          ],
          at: { ball: [7.4, 5.4], wide: [6, 8], middle: [7, 5.8] },
        },
      ],
    },
  ],
  tennis: [
    {
      title: ["Cross spielen, longline öffnen", "Cross-court, then down the line"],
      goal: [
        "Über die Diagonale Sicherheit gewinnen und den kürzeren Ball longline spielen.",
        "Build the rally cross-court and take the shorter ball down the line.",
      ],
      pitch: "full",
      category: "attack",
      players: ["Zwei Spieler, Einzelfeld", "Two players, singles court"],
      equipment: ["Ballkorb und zwei Zielhütchen", "Ball basket and two target cones"],
      progress: [
        "Frei ausspielen, sobald der erste Ball longline gespielt ist.",
        "Play the point out after the first ball down the line.",
      ],
      team: {
        player: ["attack", "A", [0.2, 8.8]],
        rival: ["defence", "B", [23.8, 2.6]],
        ball: ["ball", "", [0.9, 8.4]],
      },
      steps: [
        {
          title: ["Cross eröffnen", "Open cross-court"],
          notes: [
            "Hoch über die Netzmitte. Dort ist das Netz am niedrigsten.",
            "High over the middle of the net, where it is lowest.",
          ],
          go: { ball: -16 },
          flight: "pass",
          seconds: 1.5,
        },
        {
          title: ["Zurück zur Mitte", "Recover"],
          notes: [
            "Nach dem Schlag zur Mitte der möglichen Winkel zurück.",
            "Recover to the middle of the possible angles after each shot.",
          ],
          at: { ball: [22.8, 2.6], player: [-0.1, 6.6] },
          go: { ball: 14, player: 0, rival: 0 },
          flight: "pass",
          seconds: 1.5,
        },
        {
          title: ["Kürzeren Ball angreifen", "Attack the shorter ball"],
          notes: [
            "Einen Schritt ins Feld, den Ball früh treffen und longline spielen.",
            "Step into the court, take it early and go down the line.",
          ],
          at: { ball: [3.4, 8.2], player: [2.7, 8.5], rival: [24, 4.4] },
          go: { ball: 0, rival: 0 },
          flight: "ground",
          shot: true,
          seconds: 1.1,
        },
        {
          title: ["Freie Seite getroffen", "Into the open side"],
          notes: ["Dem Ball nachgehen und die Mitte schließen.", "Follow the ball in and close the middle."],
          at: { ball: [22.9, 8.9], rival: [24.2, 7.4], player: [4.4, 7.4] },
        },
      ],
    },
    {
      title: ["Angriffsball und Volley", "Approach and volley"],
      goal: [
        "Hinter einem tiefen Angriffsball ans Netz gehen und den Passierball volley nehmen.",
        "Come in behind a deep approach and put the passing shot away.",
      ],
      pitch: "full",
      category: "drill",
      players: ["Zwei Spieler", "Two players"],
      equipment: ["Ballkorb", "Ball basket"],
      progress: [
        "Der Gegner darf lobben. Dann zählt der erste Schritt nach hinten.",
        "The opponent may lob. Then the first step back counts.",
      ],
      team: {
        player: ["attack", "A", [1, 6]],
        rival: ["defence", "B", [24.1, 5]],
        ball: ["ball", "", [6.2, 7.2]],
      },
      steps: [
        {
          title: ["Kurzen Ball anlaufen", "Move to the short ball"],
          notes: [
            "Mit kleinen Schritten zum Ball, der Schläger ist schon hinten.",
            "Small steps to the ball with the racket already back.",
          ],
          go: { player: 0 },
          seconds: 1,
        },
        {
          title: ["Longline angreifen", "Approach down the line"],
          notes: [
            "Longline und lang. So bleibt der Weg ans Netz am kürzesten.",
            "Deep and down the line keeps the way to the net short.",
          ],
          at: { player: [5.5, 7.5] },
          go: { ball: 0, player: 0, rival: 0 },
          flight: "ground",
          shot: true,
          seconds: 1.3,
        },
        {
          title: ["Netz abdecken", "Cover the net"],
          notes: [
            "Beim Schlag des Gegners stehen beide Füße. Danach auf den Ball zu.",
            "Split step as the opponent hits, then move to the ball.",
          ],
          at: { player: [9.6, 6.9], ball: [22.4, 8.4], rival: [23.4, 8.1] },
          go: { ball: 0 },
          flight: "ground",
          seconds: 1,
        },
        {
          title: ["Volley in den freien Raum", "Volley into the space"],
          notes: [
            "Kurze Bewegung, fester Griff, cross in das leere Feld.",
            "Short movement, firm grip, cross into the open court.",
          ],
          at: { ball: [10.6, 6.2], player: [10.1, 6.4] },
          go: { ball: 0 },
          flight: "ground",
          shot: true,
          seconds: 0.9,
        },
        {
          title: ["Punkt", "Point"],
          notes: ["Am Netz bleiben, bis der Ball zweimal aufkommt.", "Stay at the net until the second bounce."],
          at: { ball: [18.4, 2.2], rival: [22.8, 5.6] },
        },
      ],
    },
  ],
  "table-tennis": [
    {
      title: ["Rückhand, Umspringen, Vorhand", "Backhand, step around, forehand"],
      goal: [
        "Drei Bälle, drei Stellungen: Beinarbeit im festen Rhythmus.",
        "Three balls, three positions: footwork in a steady rhythm.",
      ],
      pitch: "full",
      category: "drill",
      players: ["Übender und Blockspieler", "Player and blocker"],
      equipment: ["Tisch, Netz und Bälle", "Table, net and balls"],
      progress: [
        "Der dritte Ball kommt frei in die Vorhand oder zurück in die Rückhand.",
        "The third ball goes either wide or back to the backhand.",
      ],
      team: {
        player: ["attack", "A", [-0.24, 0.46]],
        rival: ["defence", "B", [2.96, 1.08]],
        ball: ["ball", "", [0.08, 0.4]],
      },
      steps: [
        {
          title: ["Rückhand diagonal", "Backhand diagonal"],
          notes: ["Vor dem Körper treffen, der Schläger bleibt oben.", "Contact in front, racket stays up."],
          go: { ball: 0 },
          flight: "pass",
          seconds: 0.9,
        },
        {
          title: ["Block zurück in die Rückhand", "Block back to the backhand"],
          notes: [
            "Schon beim Block umspringen: linker Fuß nach außen, Körper frei.",
            "Step around during the block: outside foot first, body clear.",
          ],
          at: { ball: [2.66, 1.1] },
          go: { ball: 0, player: 0 },
          flight: "pass",
          seconds: 0.9,
        },
        {
          title: ["Vorhand aus der Rückhandecke", "Forehand from the backhand corner"],
          notes: ["Mit der Hüfte eröffnen, wieder diagonal.", "Open with the hips, diagonal again."],
          at: { ball: [0.08, 0.32], player: [-0.22, 0.1] },
          go: { ball: 0 },
          flight: "pass",
          shot: true,
          seconds: 0.9,
        },
        {
          title: ["Block weit in die Vorhand", "Block wide to the forehand"],
          notes: ["Mit zwei Nachstellschritten in die weite Vorhand.", "Two side steps to the wide forehand."],
          at: { ball: [2.66, 1.14] },
          go: { ball: 0, player: 0 },
          flight: "pass",
          seconds: 0.9,
        },
        {
          title: ["Vorhand im Lauf", "Forehand on the move"],
          notes: [
            "Erst stehen, dann schlagen. Danach beginnt der Rhythmus von vorn.",
            "Set the feet, then hit. Then the rhythm starts again.",
          ],
          at: { ball: [0.08, 1.3], player: [-0.24, 1.24] },
        },
      ],
    },
    {
      title: ["Kurzen Aufschlag flippen", "Flick the short serve"],
      goal: [
        "Den kurzen Aufschlag aktiv annehmen und den vierten Ball bestimmen.",
        "Attack the short serve and control the fourth ball.",
      ],
      pitch: "full",
      category: "attack",
      players: ["Aufschläger und Rückschläger", "Server and receiver"],
      equipment: ["Tisch, Netz und Bälle", "Table, net and balls"],
      progress: [
        "Kurz oder lang aufschlagen lassen. Erst die Länge lesen, dann entscheiden.",
        "Mix short and long serves. Read the length before deciding.",
      ],
      team: {
        rival: ["defence", "B", [2.96, 1.1]],
        player: ["attack", "A", [-0.26, 0.7]],
        ball: ["ball", "", [2.7, 1.06]],
      },
      steps: [
        {
          title: ["Aufschlag kurz in die Vorhand", "Short serve to the forehand"],
          notes: ["Auf den Ballen stehen und die Schlägerhaltung lesen.", "Stay on your toes and read the racket."],
          go: { ball: 0, player: 0 },
          flight: "pass",
          seconds: 1.1,
        },
        {
          title: ["Unter den Tisch treten", "Step under the table"],
          notes: [
            "Der rechte Fuß geht unter den Tisch. Der Ball wird am höchsten Punkt getroffen.",
            "The right foot steps under the table. Meet the ball at its highest point.",
          ],
          at: { ball: [0.86, 1.12], player: [-0.12, 1.12] },
          go: { ball: 0 },
          flight: "ground",
          shot: true,
          seconds: 0.7,
        },
        {
          title: ["Lang in die Rückhand", "Long to the backhand"],
          notes: ["Sofort zurück in die Grundstellung.", "Recover to the ready position at once."],
          at: { ball: [2.6, 1.32] },
          go: { ball: 0, player: 0, rival: 0 },
          flight: "pass",
          seconds: 0.9,
        },
        {
          title: ["Den vierten Ball angreifen", "Attack the next ball"],
          notes: [
            "Der Gegner spielt unter Druck. Jetzt mit Topspin übernehmen.",
            "The opponent is under pressure. Take over with topspin.",
          ],
          at: { ball: [0.3, 0.72], player: [-0.3, 0.74], rival: [2.98, 1.3] },
        },
      ],
    },
  ],
  badminton: [
    {
      title: ["Doppel: Smash und Netz", "Doubles: smash and net"],
      goal: [
        "Hintereinander stehen, steil angreifen und den kurzen Ball am Netz abfangen.",
        "Attack front and back and kill the short reply at the net.",
      ],
      pitch: "doubles",
      category: "attack",
      players: ["Doppel gegen Doppel", "Doubles against doubles"],
      equipment: ["Netz, Schläger, Federbälle", "Net, rackets and shuttles"],
      progress: [
        "Kommt der Ball hoch zurück, tauschen beide die Plätze, ohne den Angriff abzugeben.",
        "If the reply is high, both rotate without giving up the attack.",
      ],
      team: {
        back: ["attack", "A", [2.2, 2.6]],
        front: ["attack", "B", [4.9, 3.1]],
        one: ["defence", "C", [9.8, 1.6]],
        two: ["defence", "D", [9.8, 4.5]],
        ball: ["ball", "", [9.3, 4.2]],
      },
      steps: [
        {
          title: ["Der Gegner spielt hoch", "The opponents lift"],
          notes: [
            "Ein hoher Ball ist das Signal: A geht hinter den Ball, B bleibt vorn.",
            "A lift is the signal: A gets behind the shuttle, B stays in front.",
          ],
          go: { ball: 0, back: 0 },
          flight: "kick",
          seconds: 1.7,
        },
        {
          title: ["Smash zwischen die Gegner", "Smash down the middle"],
          notes: [
            "Steil auf die Mitte. Beide zögern, wer den Ball nimmt.",
            "Steep to the middle. Both hesitate over who takes it.",
          ],
          at: { ball: [1.7, 4.3], back: [1.3, 4.5] },
          go: { ball: 0, front: 0 },
          flight: "ground",
          shot: true,
          seconds: 0.7,
        },
        {
          title: ["Kurze Abwehr abfangen", "Intercept the block"],
          notes: [
            "B hat den Schläger über der Netzkante und geht dem Ball entgegen.",
            "B keeps the racket above the tape and moves towards the shuttle.",
          ],
          at: { ball: [9.2, 3.2], front: [5.4, 3.6], one: [9.6, 2.3] },
          go: { ball: 0 },
          flight: "ground",
          seconds: 0.9,
        },
        {
          title: ["Am Netz töten", "Kill at the net"],
          notes: ["Kurze Bewegung aus dem Handgelenk nach unten.", "A short downward movement from the wrist."],
          at: { ball: [6.3, 3.9], front: [5.9, 3.9] },
          go: { ball: 0 },
          flight: "ground",
          shot: true,
          seconds: 0.6,
        },
        {
          title: ["Punkt", "Point"],
          notes: ["Beide kehren in die Angriffsstellung zurück.", "Both return to the attacking formation."],
          at: { ball: [8.9, 5.3], back: [2.2, 3.4] },
        },
      ],
    },
    {
      title: ["Beinarbeit über vier Ecken", "Four-corner footwork"],
      goal: [
        "Jede Ecke mit dem richtigen letzten Schritt erreichen und zur Mitte zurückkehren.",
        "Reach every corner with the right last step and recover to the centre.",
      ],
      pitch: "full",
      category: "drill",
      players: ["Ein Spieler, ein Zuspieler", "One player, one feeder"],
      equipment: ["Federbälle, vier Hütchen", "Shuttles and four cones"],
      progress: [
        "Die Reihenfolge der Ecken ansagen, später nur noch zeigen.",
        "Call the corners, later only point at them.",
      ],
      marks: [
        ["cone", [5.9, 0.9]],
        ["cone", [5.9, 5.2]],
        ["cone", [0.7, 0.9]],
        ["cone", [0.7, 5.2]],
      ],
      team: {
        player: ["attack", "A", [3.4, 3.05]],
        rival: ["defence", "Z", [9.4, 3.05]],
        ball: ["ball", "", [9, 3.05]],
      },
      steps: [
        {
          title: ["Mitte: bereit stehen", "Centre: be ready"],
          notes: ["Auftaktsprung, sobald der Zuspieler trifft.", "Split step as the feeder hits."],
          go: { ball: 0, player: 0 },
          flight: "pass",
          seconds: 1.1,
        },
        {
          title: ["Vorn mit Ausfallschritt", "Front: lunge"],
          notes: [
            "Die Ferse setzt zuerst auf, das Knie zeigt zum Fuß. Dann zurück.",
            "Heel first, knee over the foot. Then recover.",
          ],
          at: { ball: [5.9, 5], player: [5.3, 4.7] },
          go: { ball: 0, player: 0 },
          flight: "kick",
          seconds: 1.3,
        },
        {
          title: ["Über die Mitte nach hinten", "Through the centre to the back"],
          notes: [
            "Aufdrehen und mit drei Schritten hinter den Ball.",
            "Turn and get behind the shuttle in three steps.",
          ],
          at: { ball: [9, 3], player: [3.4, 3.05] },
          go: { ball: 0, player: 0 },
          flight: "kick",
          seconds: 1.5,
        },
        {
          title: ["Hinten umspringen", "Scissor jump at the back"],
          notes: [
            "Im Sprung die Beine wechseln und mit dem Schlag nach vorn landen.",
            "Switch legs in the air and land moving forward.",
          ],
          at: { ball: [0.9, 1.1], player: [1.2, 1.4] },
        },
      ],
    },
  ],
  "field-hockey": [
    {
      title: ["Rückpass von der Grundlinie", "Pull back from the byline"],
      goal: [
        "Über rechts bis zur Grundlinie und flach in den Rücken der Abwehr spielen.",
        "Go down the right to the byline and pull the ball back behind the defence.",
      ],
      pitch: "zone",
      category: "attack",
      players: ["Drei Angreifer, zwei Verteidiger, Torwart", "Three attackers, two defenders, goalkeeper"],
      equipment: ["Bälle, Tor", "Balls and goal"],
      progress: [
        "Schließt die Abwehr die Mitte, spielt die 7 hoch an den langen Pfosten.",
        "If the middle is closed, the 7 goes to the far post instead.",
      ],
      team: {
        wing: ["attack", "7", [71, 47]],
        striker: ["attack", "9", [74, 30]],
        inside: ["attack", "10", [70.5, 21]],
        back: ["defence", "2", [77.5, 45]],
        stopper: ["defence", "5", [82, 31]],
        keeper: ["defence", "1", [89.8, 28.2]],
        ball: ["ball", "", [71.7, 46.6]],
      },
      steps: [
        {
          title: ["Außen vorbeigehen", "Beat the full-back"],
          notes: [
            "Den Ball weit rechts führen und mit Tempo am Verteidiger vorbeiziehen.",
            "Keep the ball wide on the right and accelerate past the defender.",
          ],
          go: { wing: 30, striker: 0, inside: 0, back: 0, stopper: 0 },
          seconds: 2.2,
        },
        {
          title: ["Kopf hoch an der Grundlinie", "Head up at the byline"],
          notes: [
            "Die 9 zieht den Verteidiger an den kurzen Pfosten. Dahinter wird es frei.",
            "The 9 takes the defender to the near post. Space opens behind.",
          ],
          at: {
            wing: [88.4, 40.5],
            ball: [88.7, 39.8],
            striker: [87, 32],
            inside: [79.5, 27],
            back: [86.6, 42],
            stopper: [88, 32.6],
            keeper: [90.2, 30.2],
          },
          go: { ball: 0, inside: 0 },
          flight: "ground",
          seconds: 1.1,
        },
        {
          title: ["Aus dem Lauf abschließen", "Finish on the run"],
          notes: [
            "Die 10 trifft den Ball am Siebenmeterpunkt, flach neben den Torwart.",
            "The 10 meets the ball at the penalty spot and places it low.",
          ],
          at: { inside: [84, 28.2], ball: [84.6, 28.5] },
          go: { ball: 0 },
          flight: "ground",
          shot: true,
          seconds: 0.8,
        },
        {
          title: ["Tor", "Goal"],
          notes: ["Schläger unten lassen und nachsetzen.", "Stick down, follow in."],
          at: { ball: [92, 26.6], keeper: [90.3, 28.8] },
        },
      ],
    },
    {
      title: ["Auslösen über außen", "Outlet to the side"],
      goal: [
        "Aus der eigenen Hälfte geordnet am ersten Pressing vorbeispielen.",
        "Play out of your own half past the first press.",
      ],
      pitch: "full",
      category: "attack",
      players: ["Fünf Aufbauspieler, drei Stürmer im Pressing", "Five players building up, three pressing"],
      equipment: ["Bälle, Leibchen", "Balls and bibs"],
      progress: [
        "Das Pressing darf nachschieben. Der Aufbau dreht über den freien Innenverteidiger um.",
        "The press may follow. Turn the play through the free centre-back.",
      ],
      team: {
        left: ["attack", "4", [18, 21]],
        right: ["attack", "5", [18, 35]],
        wide: ["attack", "2", [26, 49.5]],
        six: ["attack", "6", [34, 28]],
        link: ["attack", "8", [46, 41]],
        one: ["defence", "9", [30, 25]],
        two: ["defence", "10", [31, 38]],
        three: ["defence", "11", [38, 45]],
        ball: ["ball", "", [18.9, 21.6]],
      },
      steps: [
        {
          title: ["Quer verlagern", "Switch across"],
          notes: [
            "Hart und flach auf den zweiten Innenverteidiger. Der erste Stürmer muss laufen.",
            "Firm and flat to the other centre-back. The first presser has to run.",
          ],
          go: { ball: 0, one: 0 },
          flight: "ground",
          seconds: 1.3,
        },
        {
          title: ["Außenverteidiger anspielen", "Find the full-back"],
          notes: [
            "Die 2 steht an der Seitenlinie und nimmt den Ball offen nach vorn mit.",
            "The 2 stands on the sideline and receives facing forward.",
          ],
          at: { ball: [18.9, 34.6], one: [26, 31], six: [35, 33] },
          go: { ball: 0, three: 0, link: 0 },
          flight: "ground",
          seconds: 1.2,
        },
        {
          title: ["Durch das Fenster", "Through the window"],
          notes: [
            "Rückt die 11 heraus, öffnet sich hinter ihr der Pass auf die 8.",
            "When the 11 steps out, the pass to the 8 opens behind.",
          ],
          at: { ball: [26.8, 48.8], three: [33, 47], link: [47, 43], two: [31, 42] },
          go: { ball: -12, link: 0 },
          flight: "ground",
          seconds: 1.5,
        },
        {
          title: ["Aufdrehen und Tempo machen", "Turn and go"],
          notes: ["Drei Gegner sind überspielt. Jetzt nach vorn.", "Three opponents are out of the game. Go forward."],
          at: { ball: [51, 40.4], link: [50.2, 41], wide: [34, 50] },
        },
      ],
    },
  ],
  futsal: [
    {
      title: ["Parallelball an der Linie", "Parallel ball down the line"],
      goal: [
        "Passen, durchlaufen und den Ball hinter dem Verteidiger wiederbekommen.",
        "Pass, run through and get the ball back behind the defender.",
      ],
      pitch: "half",
      category: "attack",
      players: ["Vier Angreifer, zwei Verteidiger, Torwart", "Four attackers, two defenders, goalkeeper"],
      equipment: ["Futsalball und Tor", "Futsal ball and goal"],
      progress: [
        "Die 7 entscheidet selbst zwischen Parallelball und Pass auf den Pivot.",
        "The 7 chooses between the parallel ball and the pivot.",
      ],
      team: {
        fixo: ["attack", "4", [22.5, 10]],
        right: ["attack", "7", [27, 17.6]],
        left: ["attack", "8", [28, 3]],
        pivot: ["attack", "10", [33.5, 7.6]],
        one: ["defence", "2", [28.8, 14.8]],
        two: ["defence", "3", [27, 10.4]],
        keeper: ["defence", "1", [38.9, 10]],
        ball: ["ball", "", [23.1, 10.4]],
      },
      steps: [
        {
          title: ["Außen anspielen", "Play it wide"],
          notes: [
            "Fest in den vorderen Fuß, dann sofort weiterlaufen.",
            "Firm into the front foot, then keep running.",
          ],
          go: { ball: 0 },
          flight: "ground",
          seconds: 1,
        },
        {
          title: ["Hinter dem Verteidiger starten", "Run behind the defender"],
          notes: [
            "Die 4 läuft diagonal an die Linie. Der Verteidiger schaut noch zum Ball.",
            "The 4 runs diagonally to the line while the defender watches the ball.",
          ],
          at: { ball: [27.5, 17.1], one: [28.4, 16], two: [25.6, 11.4] },
          go: { fixo: -26, two: 0 },
          seconds: 1.4,
        },
        {
          title: ["Parallel zur Linie", "Parallel to the line"],
          notes: [
            "Der Ball rollt an der Linie entlang in den Lauf, nicht in den Fuß.",
            "The ball runs along the line into stride, not to the feet.",
          ],
          at: { fixo: [31, 15.4], two: [29.4, 12.4] },
          go: { ball: 0, fixo: 0, left: 0 },
          flight: "ground",
          seconds: 1,
        },
        {
          title: ["Flach an den zweiten Pfosten", "Flat to the far post"],
          notes: [
            "Scharf vor dem Torwart her. Die 8 kommt am zweiten Pfosten an.",
            "Hard across the keeper. The 8 arrives at the far post.",
          ],
          at: { ball: [36, 17], fixo: [35.4, 16.8], left: [36.4, 6.6], two: [33.8, 12.6], keeper: [38.8, 11.6] },
          go: { ball: 0, left: 0 },
          flight: "ground",
          seconds: 0.9,
        },
        {
          title: ["Über die Linie drücken", "Tap it in"],
          notes: ["Der Körper bleibt über dem Ball.", "Keep the body over the ball."],
          at: { ball: [38.7, 8.6], left: [38.2, 8.3], keeper: [38.9, 11] },
        },
      ],
    },
    {
      title: ["Eckstoß mit Block", "Corner with a screen"],
      goal: [
        "Mit einem Block einen freien Schuss aus der zweiten Reihe herausspielen.",
        "Use a screen to free a shot from the edge.",
      ],
      pitch: "half",
      category: "set-piece",
      players: ["Vier Angreifer, drei Verteidiger, Torwart", "Four attackers, three defenders, goalkeeper"],
      equipment: ["Futsalball und Tor", "Futsal ball and goal"],
      progress: [
        "Rückt der Block mit heraus, geht der Ball an den ersten Pfosten.",
        "If the defence follows the screen, play the near post.",
      ],
      team: {
        taker: ["attack", "7", [39.6, 0.6]],
        screen: ["attack", "10", [32, 8.2]],
        shooter: ["attack", "8", [28.4, 12.2]],
        near: ["attack", "4", [35.4, 11.6]],
        one: ["defence", "2", [36.8, 5.6]],
        two: ["defence", "3", [33.2, 9.6]],
        three: ["defence", "5", [36.6, 11]],
        keeper: ["defence", "1", [39.1, 9.4]],
        ball: ["ball", "", [39.3, 0.9]],
      },
      steps: [
        {
          title: ["Aufstellen, Zeichen geben", "Set up and signal"],
          notes: [
            "Der Schütze hebt die Hand. Die 10 stellt den Block, die 4 zieht zum Tor.",
            "The taker raises a hand. The 10 sets the screen, the 4 goes to goal.",
          ],
          go: { screen: 0, shooter: 22, near: 0 },
          seconds: 1.3,
        },
        {
          title: ["Rückpass an die Kante", "Back to the edge"],
          notes: ["Flach und fest, in den Lauf des Schützen.", "Low and firm, into the shooter's stride."],
          at: { screen: [32.6, 9], shooter: [30.2, 8], near: [37.4, 9.9], three: [37.8, 10.6] },
          go: { ball: 0 },
          flight: "ground",
          seconds: 1,
        },
        {
          title: ["Direkt schießen", "Shoot first time"],
          notes: [
            "Mit dem Spann durch die Lücke, flach neben den Pfosten.",
            "With the laces through the gap, low beside the post.",
          ],
          at: { ball: [30.9, 7.6], one: [35.2, 6.4] },
          go: { ball: 0 },
          flight: "ground",
          shot: true,
          seconds: 0.9,
        },
        {
          title: ["Tor", "Goal"],
          notes: ["Die 4 bleibt am zweiten Pfosten für den Abpraller.", "The 4 waits at the far post for the rebound."],
          at: { ball: [40.5, 9], keeper: [39.2, 9.9] },
        },
      ],
    },
  ],
  "american-football": [
    {
      title: ["Power Run", "Power run"],
      goal: [
        "Mit einem ziehenden Guard Überzahl an der Lücke schaffen.",
        "Pull a guard to outnumber the defence at the point of attack.",
      ],
      pitch: "zone",
      category: "attack",
      players: [
        "Fünf Linemen, Quarterback, Runningback, sechs Verteidiger",
        "Five linemen, quarterback, running back, six defenders",
      ],
      equipment: ["Football, zwei Trikotfarben, Blockpolster", "Football, two jersey colours, blocking pads"],
      progress: [
        "Der Linebacker darf sich vor dem Snap bewegen. Der Guard blockt den ersten Verteidiger, der auftaucht.",
        "The linebacker may move before the snap. The guard blocks the first defender to show.",
      ],
      marks: [["line", [98, 0]]],
      team: {
        lt: ["attack", "72", [96.6, 19.4]],
        lg: ["attack", "64", [96.6, 23]],
        c: ["attack", "55", [96.6, 26.6]],
        rg: ["attack", "66", [96.6, 30.2]],
        rt: ["attack", "78", [96.6, 33.8]],
        qb: ["attack", "12", [92.4, 26.6]],
        rb: ["attack", "22", [88.6, 26.6]],
        d1: ["defence", "91", [99.6, 18]],
        d2: ["defence", "95", [99.6, 24.8]],
        d3: ["defence", "98", [99.6, 28.6]],
        d4: ["defence", "94", [99.6, 35.8]],
        l1: ["defence", "52", [104.4, 23.4]],
        l2: ["defence", "54", [104.4, 31.6]],
        ball: ["ball", "", [96.2, 26.8]],
      },
      steps: [
        {
          title: ["Snap", "Snap"],
          notes: [
            "Mit dem Snap zieht die 64 hinter der Linie nach rechts. Alle anderen blocken nach innen.",
            "On the snap the 64 pulls behind the line to the right. Everyone else blocks down.",
          ],
          go: { ball: 0, lg: 34, rb: 0, rt: 0 },
          flight: "ground",
          seconds: 1.3,
        },
        {
          title: ["Übergabe", "Hand-off"],
          notes: [
            "Der Runningback nimmt den Ball mit beiden Armen auf und bleibt hinter dem Guard.",
            "The running back takes the ball with both arms and stays behind the guard.",
          ],
          at: {
            lt: [98.4, 19],
            lg: [94.6, 37],
            c: [98.4, 25.4],
            rg: [98.4, 29],
            rt: [99, 32.2],
            qb: [91.6, 28.4],
            rb: [91.4, 31.6],
            ball: [91.7, 30.8],
            d1: [97.4, 22.2],
            d3: [100.4, 30.2],
            l1: [103.4, 26.6],
            l2: [102.6, 35.4],
          },
          go: { rb: -14, lg: -10, l2: 0 },
          flight: "ground",
          seconds: 1.5,
        },
        {
          title: ["Durch die Lücke", "Hit the hole"],
          notes: [
            "Innen am Block der 64 vorbei, die Schultern zeigen zur Endzone.",
            "Cut inside off the 64's block with square shoulders.",
          ],
          at: {
            lg: [101.6, 38.6],
            rb: [100.8, 35.6],
            ball: [101.3, 35.2],
            l2: [103.4, 40],
            d4: [98.6, 40.2],
            l1: [104, 30.4],
          },
          go: { rb: 0, l1: 0 },
          seconds: 1.5,
        },
        {
          title: ["Touchdown", "Touchdown"],
          notes: ["Mit beiden Händen am Ball durch den Kontakt laufen.", "Both hands on the ball through contact."],
          at: { rb: [113, 36.6], ball: [113.5, 36.2], l1: [109.4, 34] },
        },
      ],
    },
    {
      title: ["Screenpass", "Screen pass"],
      goal: [
        "Den Pass Rush kommen lassen und hinter ihm über den Runningback spielen.",
        "Let the pass rush come and throw behind it to the running back.",
      ],
      pitch: "zone",
      category: "attack",
      players: [
        "Fünf Linemen, Quarterback, Runningback, fünf Verteidiger",
        "Five linemen, quarterback, running back, five defenders",
      ],
      equipment: ["Football, zwei Trikotfarben", "Football and two jersey colours"],
      progress: [
        "Bleibt die Defense zu Hause, wirft der Quarterback den Ball vor die Füße des Runningbacks.",
        "If the defence stays home, the quarterback throws it at the back's feet.",
      ],
      marks: [["line", [100, 0]]],
      team: {
        lt: ["attack", "72", [98.6, 17.4]],
        lg: ["attack", "64", [98.6, 21]],
        c: ["attack", "55", [98.6, 24.6]],
        rg: ["attack", "66", [98.6, 28.2]],
        rt: ["attack", "78", [98.6, 31.8]],
        qb: ["attack", "12", [94.6, 24.6]],
        rb: ["attack", "22", [94, 29.6]],
        d1: ["defence", "91", [101.6, 17]],
        d2: ["defence", "95", [101.6, 22.6]],
        d3: ["defence", "98", [101.6, 27]],
        d4: ["defence", "94", [101.6, 33.6]],
        l2: ["defence", "54", [106.4, 33]],
        ball: ["ball", "", [95, 25]],
      },
      steps: [
        {
          title: ["Pass antäuschen", "Sell the pass"],
          notes: [
            "Die Linie blockt kurz und lässt den Rush dann durch.",
            "The line blocks briefly, then lets the rush through.",
          ],
          go: { qb: 0, d2: 0, d3: 0, d4: 0 },
          seconds: 1.5,
        },
        {
          title: ["Unauffällig lösen", "Slip out"],
          notes: [
            "Die 22 blockt an und läuft hinter die Linie. Drei Linemen gehen mit nach außen.",
            "The 22 chips and slips behind the line. Three linemen release with him.",
          ],
          at: {
            qb: [88.4, 24.6],
            ball: [88.8, 25],
            d1: [95, 17.4],
            d2: [93.6, 21.8],
            d3: [93.4, 26.4],
            d4: [94.4, 32.2],
            rb: [96.4, 33.8],
          },
          go: { rb: 14, c: 18, rg: 12, rt: 0 },
          seconds: 1.5,
        },
        {
          title: ["Über den Rush werfen", "Throw over the rush"],
          notes: [
            "Weicher Pass über die Hände. Die 22 dreht sich erst nach dem Fangen nach vorn.",
            "Soft pass over the hands. The 22 turns upfield after the catch.",
          ],
          at: {
            rb: [96.6, 42.6],
            c: [102, 34.4],
            rg: [102.6, 39],
            rt: [103, 43.6],
            d2: [91, 22.4],
            d3: [91, 26.6],
            l2: [107, 38.4],
          },
          go: { ball: -30 },
          flight: "pass",
          seconds: 1.2,
        },
        {
          title: ["Der Mauer folgen", "Follow the wall"],
          notes: [
            "Hinter den drei Blockern bleiben, dann an der Seitenlinie Tempo aufnehmen.",
            "Stay behind the three blockers, then accelerate along the sideline.",
          ],
          at: { ball: [97, 42.2], l2: [106.2, 40.4], rg: [104.6, 40] },
          go: { rb: 26, rt: 0 },
          seconds: 1.9,
        },
        {
          title: ["Touchdown", "Touchdown"],
          notes: ["Der Ball bleibt im äußeren Arm.", "Keep the ball in the outside arm."],
          at: { rb: [113.6, 47], ball: [114, 47.4], rt: [111.4, 43.4] },
        },
      ],
    },
  ],
};

function buildDrill(sport: CoachSport, drill: Drill, locale: CoachLocale): CoachPlay {
  const t = (copy: Copy) => localized(copy, locale);
  const { field, project } = coachFieldLayout(sport, drill.pitch);
  const marks = (drill.marks ?? []).map(([kind, point, label = ""], index): CoachPiece => {
    const [x, y] = project(point);
    if (kind !== "line") return { id: "mark-" + index, kind, x, y, label };
    return { id: "mark-" + index, kind, x, y, x2: x, y2: project([point[0], field.width])[1], label, tone: "sky" };
  });
  const places = new Map<string, FieldPoint>(Object.entries(drill.team).map(([id, [, , point]]) => [id, point]));
  const phases = drill.steps.map(step => {
    for (const [id, point] of Object.entries(step.at ?? {})) places.set(id, point);
    return new Map(places);
  });
  return {
    ...makeCoachPlay(locale, sport),
    title: t(drill.title),
    description: t(drill.goal),
    pitch: drill.pitch,
    category: drill.category,
    plan: {
      objective: t(drill.goal),
      players: t(drill.players),
      equipment: t(drill.equipment),
      progression: t(drill.progress),
      minutes: 12,
    },
    frames: drill.steps.map((step, index) => {
      const at = phases[index];
      const next = phases[index + 1];
      const items = Object.entries(drill.team).map(([id, [kind, label]]): CoachPiece => {
        const [x, y] = project(at.get(id)!);
        return { id, kind, x, y, label };
      });
      const routes = Object.entries(next ? (step.go ?? {}) : {}).map(([id, curve]): CoachPiece => {
        const [x, y] = project(at.get(id)!);
        const [x2, y2] = project(next.get(id)!);
        const kind = drill.team[id][0] === "ball" ? (step.shot ? "kick" : "pass") : "run";
        return { id: "route-" + id, kind, x, y, x2, y2, label: "", ...(curve ? { curve } : {}) };
      });
      return {
        id: index ? "step-" + index : "setup",
        title: t(step.title),
        notes: t(step.notes),
        seconds: step.seconds ?? 1.6,
        hold: 0.6,
        transition: "smooth",
        ballFlight: step.flight ?? "ground",
        items: [...marks, ...items, ...routes],
      };
    }),
  };
}

export function coachDrills(sport: CoachSport, locale: CoachLocale): CoachPlay[] {
  return (drills[sport] ?? []).map(drill => buildDrill(sport, drill, locale));
}
