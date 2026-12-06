// src/data/practiceQuestions.ts
// Independent NJ permit-study questions.
// Reviewed December 6, 2026.
// Keeps the existing 50 IDs and field shape for app and website.
// These are not official MVC exam questions or a complete study syllabus.
//
// References:
// https://www.nj.gov/mvc/pdf/license/drivermanual.pdf
// https://www.nj.gov/mvc/license/firstlic.htm
// https://www.nj.gov/mvc/license/licfees.htm
// https://www.nj.gov/mvc/license/sample_knowledge_test.htm
// https://www.nj.gov/mvc/drivertopics/driversafe.htm
// https://pub.njleg.state.nj.us/Bills/2024/PL25/248_.HTM
// Lane markings: FHWA MUTCD, Part 3.
// https://highways.dot.gov/safety/proven-safety-countermeasures/roundabouts
// https://www.weather.gov/safety/flood-turn-around-dont-drown

export interface PracticeQuestion {
  id: string
  question: string
  answers: [string, string, string, string]
  correctIndex: 0 | 1 | 2 | 3
  explanation: string
}

export const practiceQuestions: PracticeQuestion[] = [
  {
    id: "q1",
    question:
      "What is the safest approach when driving through a school area?",
    answers: [
      "Keep normal speed if traffic is light",
      "Slow down, follow posted signs, and watch for children",
      "Pass slower drivers quickly",
      "Use your horn near crossings",
    ],
    correctIndex: 1,
    explanation:
      "In school areas, drivers should slow down, follow posted limits, and stay alert for children, buses, and crossing activity.",
  },
  {
    id: "q2",
    question:
      "In New Jersey, when are headlights required during rain or snow?",
    answers: [
      "Only after the streetlights come on",
      "Only when driving on a highway",
      "When windshield wipers are being used",
      "Only when another vehicle is approaching",
    ],
    correctIndex: 2,
    explanation:
      "Use headlights with the wipers in rain, snow, or ice. They are also required from 30 minutes after sunset to 30 minutes before sunrise and when visibility is 500 feet or less.",
  },
  {
    id: "q3",
    question:
      "What must you do at a flashing red traffic signal at an intersection?",
    answers: [
      "Slow down without stopping if traffic is light",
      "Stop completely, yield as necessary, and proceed when safe",
      "Wait until the signal changes to green",
      "Stop only when another vehicle is present",
    ],
    correctIndex: 1,
    explanation:
      "A flashing red intersection signal requires a full stop. Check for traffic and pedestrians, yield as required, and continue only when safe.",
  },
  {
    id: "q4",
    question:
      "What do yellow warning signs generally tell drivers?",
    answers: [
      "A hazard or road condition change is ahead",
      "Parking is allowed",
      "The road is closed",
      "A speed limit is ending",
    ],
    correctIndex: 0,
    explanation:
      "Yellow warning signs alert drivers to hazards or changing road conditions ahead.",
  },
  {
    id: "q5",
    question:
      "A pedestrian is lawfully crossing your lane in a marked crosswalk. What must you do?",
    answers: [
      "Slow down and drive around the pedestrian",
      "Continue if you have the right-of-way",
      "Stop and remain stopped until the pedestrian clears your lane and the adjacent lane in your direction",
      "Stop only if a crossing guard is present",
    ],
    correctIndex: 2,
    explanation:
      "Make a full stop and wait until the pedestrian clears your lane and the next lane going the same way. Never pass a vehicle stopped at a crosswalk.",
  },
  {
    id: "q6",
    question:
      "Which following-distance method does the NJ Driver Manual teach for good driving conditions?",
    answers: [
      "Keep a one-second gap",
      "Use the three-seconds-plus rule",
      "Keep exactly one car length at every speed",
      "Follow as closely as the driver behind you",
    ],
    correctIndex: 1,
    explanation:
      "Allow at least three seconds in good conditions. In bad weather, increase the gap to four or more seconds, with extra space as needed.",
  },
  {
    id: "q7",
    question:
      "Which actions help you change lanes safely?",
    answers: [
      "Signal and immediately move into the next lane",
      "Signal, check mirrors and blind spots, and move only when clear",
      "Check only the rearview mirror before moving",
      "Rely on the other driver to make space",
    ],
    correctIndex: 1,
    explanation:
      "Signal your intention and check mirrors and blind spots before moving. Change lanes only when there is a safe gap.",
  },
  {
    id: "q8",
    question:
      "What does a red octagonal sign mean?",
    answers: [
      "Yield",
      "Do not enter",
      "Stop",
      "Road work ahead",
    ],
    correctIndex: 2,
    explanation:
      "A red octagonal sign means Stop.",
  },
  {
    id: "q9",
    question:
      "What should a driver do when roads are wet or slippery?",
    answers: [
      "Drive at the posted limit no matter what",
      "Use cruise control for stability",
      "Reduce speed and leave more space",
      "Stay close to the vehicle ahead",
    ],
    correctIndex: 2,
    explanation:
      "Wet or slippery roads increase stopping distance, so drivers should slow down and increase following distance.",
  },
  {
    id: "q10",
    question:
      "An emergency vehicle approaches from behind with its siren and emergency lights on. What should you do?",
    answers: [
      "Maintain your speed until it changes lanes",
      "Move to the right and stop safely to let it pass",
      "Stop immediately in your travel lane",
      "Follow closely behind it through traffic",
    ],
    correctIndex: 1,
    explanation:
      "Yield by moving safely to the right and stopping for the vehicle to pass. If already in an intersection, clear it safely before pulling over.",
  },
  {
    id: "q11",
    question:
      "May an under-21 NJ GDL permit holder use a hands-free phone while driving?",
    answers: [
      "Yes, if a supervising adult approves",
      "Yes, after completing six months of practice",
      "No, the restriction includes hands-free phone use",
      "Yes, if the call lasts less than one minute",
    ],
    correctIndex: 2,
    explanation:
      "GDL restrictions prohibit handheld and hands-free phone use while driving. Permission from a supervising adult does not remove the restriction.",
  },
  {
    id: "q12",
    question:
      "A medication label warns that it may cause drowsiness. What is the safest approach before driving?",
    answers: [
      "Assume it is safe because the medication is legal",
      "Use coffee to cancel any effects",
      "Check the warning and professional guidance, and do not drive while impaired",
      "Drive only on familiar roads",
    ],
    correctIndex: 2,
    explanation:
      "Legal and prescribed medicines can still impair driving. Follow the medication warning and guidance from a doctor or pharmacist; do not drive when affected.",
  },
  {
    id: "q13",
    question:
      "What should you do if another driver is tailgating you?",
    answers: [
      "Brake suddenly to warn them",
      "Block them from passing",
      "Create more space and let them pass if possible",
      "Speed far above the limit",
    ],
    correctIndex: 2,
    explanation:
      "The safest response is to avoid escalation, increase space ahead, and allow the aggressive driver to pass when possible.",
  },
  {
    id: "q14",
    question:
      "What is the safest lighting choice when driving in fog?",
    answers: [
      "High beams",
      "No lights",
      "Low beams",
      "Hazards only",
    ],
    correctIndex: 2,
    explanation:
      "Low beams are safer in fog because high beams can create more glare.",
  },
  {
    id: "q15",
    question:
      "What should you do if you become drowsy while driving?",
    answers: [
      "Open the window and keep going",
      "Turn up music and continue",
      "Pull over safely and rest",
      "Drive faster to finish sooner",
    ],
    correctIndex: 2,
    explanation:
      "Drowsy driving is dangerous, and the safest action is to stop in a safe place and rest.",
  },
  {
    id: "q16",
    question:
      "What does a Yield sign require?",
    answers: [
      "Always a full stop",
      "Ignore cross traffic if you are first",
      "Slow down and give the right of way when needed",
      "Speed up through the intersection",
    ],
    correctIndex: 2,
    explanation:
      "A Yield sign means slow down, stay alert, and give the right of way when necessary.",
  },
  {
    id: "q17",
    question:
      "Why are blind-spot checks important?",
    answers: [
      "Mirrors do not show every area beside your vehicle",
      "They are only needed on highways",
      "They replace turn signals",
      "They are required only for parking",
    ],
    correctIndex: 0,
    explanation:
      "Mirrors do not cover every angle, so blind-spot checks help prevent lane-change collisions.",
  },
  {
    id: "q18",
    question:
      "Away from a school, a school bus stops on an undivided two-lane road with red lights flashing. How far away must approaching drivers stop?",
    answers: [
      "At least 10 feet",
      "At least 25 feet",
      "At least 15 feet",
      "At least 50 feet",
    ],
    correctIndex: 1,
    explanation:
      "Drivers in both directions must stop at least 25 feet away. On the opposite side of a raised median or safety island, the manual instead calls for slowing to 10 mph. Painted lines alone do not create that exception.",
  },
  {
    id: "q19",
    question:
      "If the rear of your vehicle begins to skid to the right, how should you initially steer?",
    answers: [
      "Sharply to the left while braking hard",
      "Keep the steering wheel fixed and accelerate",
      "Gently to the right, without oversteering",
      "Turn the steering wheel fully in either direction",
    ],
    correctIndex: 2,
    explanation:
      "Ease off the accelerator and steer in the direction the rear is sliding. As control returns, straighten the wheels. Avoid hard braking and oversteering.",
  },
  {
    id: "q20",
    question:
      "What is the best main source for studying the NJ knowledge test?",
    answers: [
      "Random online comments",
      "Only a friend's memory of the test",
      "The official NJ Driver Manual",
      "Social media clips only",
    ],
    correctIndex: 2,
    explanation:
      "The official NJ Driver Manual is the best primary study source for current knowledge-test preparation.",
  },
  {
    id: "q21",
    question:
      "What does a flashing yellow signal mean?",
    answers: [
      "Stop completely before proceeding",
      "The light is about to turn red",
      "Slow down and proceed with caution",
      "Yield to all oncoming traffic",
    ],
    correctIndex: 2,
    explanation:
      "A flashing yellow signal means slow down and proceed carefully — it does not require a full stop.",
  },
  {
    id: "q22",
    question:
      "Unless a different limit is posted, what school-zone speed limit does the NJ Driver Manual list?",
    answers: [
      "15 mph",
      "25 mph",
      "35 mph",
      "45 mph",
    ],
    correctIndex: 1,
    explanation:
      "The manual lists 25 mph for school zones. Obey posted signs and reduce speed further whenever children, traffic, or other conditions require it.",
  },
  {
    id: "q23",
    question:
      "When are you required to use your turn signal?",
    answers: [
      "Only on highways",
      "Only when other cars are nearby",
      "Before every turn and lane change",
      "Only at night",
    ],
    correctIndex: 2,
    explanation:
      "Turn signals must be used before every turn and lane change to communicate your intentions to other drivers.",
  },
  {
    id: "q24",
    question:
      "All lights at an intersection are out, and no officer is directing traffic. What should you do?",
    answers: [
      "Continue if you are on the wider road",
      "Treat the intersection as a four-way stop",
      "Stop only if you see another vehicle",
      "Follow the vehicle ahead without stopping",
    ],
    correctIndex: 1,
    explanation:
      "Stop completely and proceed using four-way-stop rules when safe. If an officer is directing traffic, follow the officer instead.",
  },
  {
    id: "q25",
    question:
      "For a driver age 21 or older operating a non-commercial vehicle, what BAC establishes intoxication under NJ law based on BAC alone?",
    answers: [
      "0.05%",
      "0.08%",
      "0.10%",
      "0.12%",
    ],
    correctIndex: 1,
    explanation:
      "The BAC threshold is 0.08%. A lower BAC does not guarantee safe or lawful driving: impairment can still support a DWI charge.",
  },
  {
    id: "q26",
    question:
      "At what BAC does the New Jersey underage drinking-and-driving rule begin for drivers under 21?",
    answers: [
      "0.08%",
      "0.05%",
      "0.01%",
      "0.10%",
    ],
    correctIndex: 2,
    explanation:
      "The underage rule begins at 0.01% BAC. Do not drink before driving; a smaller number is not a safe-driving allowance.",
  },
  {
    id: "q27",
    question:
      "You are on a highway when a vehicle approaches on an entrance ramp. What is a safe way to help it merge?",
    answers: [
      "Accelerate to prevent the vehicle from entering",
      "Stop in your lane to let it enter",
      "Adjust speed or change lanes if safe, without making an abrupt maneuver",
      "Assume the merging driver must enter immediately",
    ],
    correctIndex: 2,
    explanation:
      "The entering driver must yield to highway traffic. When safe, you can help by adjusting your speed or lane position; avoid sudden braking or unsafe lane changes.",
  },
  {
    id: "q28",
    question:
      "What does a white rectangular sign typically indicate?",
    answers: [
      "A warning about road hazards",
      "Regulatory information such as speed limits or turn restrictions",
      "A guide to a nearby service area",
      "A recreational area boundary",
    ],
    correctIndex: 1,
    explanation:
      "White rectangular signs are regulatory signs that communicate rules drivers must follow, such as speed limits.",
  },
  {
    id: "q29",
    question:
      "You hear an emergency siren but cannot yet see the vehicle. What is the safest response?",
    answers: [
      "Ignore it until you can see the vehicle",
      "Check your surroundings, slow down, and safely position yourself to yield",
      "Enter the next intersection to get out of the way",
      "Brake suddenly without checking traffic",
    ],
    correctIndex: 1,
    explanation:
      "Look and listen to locate the vehicle. Make a controlled move to yield safely, pulling right and stopping as the emergency vehicle approaches.",
  },
  {
    id: "q30",
    question:
      "What is the purpose of rumble strips on the side of a road?",
    answers: [
      "To mark bicycle lanes",
      "To alert drivers who are drifting off the roadway",
      "To indicate a school zone ahead",
      "To slow down traffic at intersections",
    ],
    correctIndex: 1,
    explanation:
      "Rumble strips create vibration and noise to warn drivers that they are drifting off the edge of the road.",
  },
  {
    id: "q31",
    question:
      "In New Jersey, how far before a turn must you signal?",
    answers: [
      "At least 10 feet",
      "At least 50 feet",
      "At least 100 feet",
      "At least 200 feet",
    ],
    correctIndex: 2,
    explanation:
      "New Jersey law requires drivers to signal at least 100 feet before making a turn.",
  },
  {
    id: "q32",
    question:
      "A green arrow points left. What does it permit you to do?",
    answers: [
      "Turn in either direction if the road appears clear",
      "Turn left after checking the intersection and yielding to anyone still in your path",
      "Turn left without checking for pedestrians",
      "Ignore a pedestrian who has not finished crossing",
    ],
    correctIndex: 1,
    explanation:
      "Proceed in the arrow direction with caution. A green arrow does not remove your duty to yield to pedestrians or other traffic still in the intersection.",
  },
  {
    id: "q33",
    question:
      "What should you do if you miss your highway exit?",
    answers: [
      "Reverse on the shoulder to reach the exit",
      "Stop and wait for traffic to clear",
      "Continue to the next exit and find an alternate route",
      "Cross the median to turn around",
    ],
    correctIndex: 2,
    explanation:
      "Missing an exit is common. The safe response is to continue forward and use the next exit — reversing or crossing a median is dangerous and illegal.",
  },
  {
    id: "q34",
    question:
      "For normal driving, what steering-wheel hand position does the NJ Driver Manual recommend?",
    answers: [
      "One hand at 12 o'clock",
      "Both hands together at the bottom",
      "Hands at the 9 and 3 o'clock positions",
      "Hands at the 12 and 6 o'clock positions",
    ],
    correctIndex: 2,
    explanation:
      "The manual recommends 9 and 3 for normal driving, with your hands on the outside of the rim. Maintain a firm, comfortable grip.",
  },
  {
    id: "q35",
    question:
      "What do yellow centerlines generally separate?",
    answers: [
      "Traffic traveling in the same direction",
      "A travel lane from the right shoulder",
      "Traffic traveling in opposite directions",
      "A parking lane from a bicycle lane",
    ],
    correctIndex: 2,
    explanation:
      "Yellow centerlines divide opposing traffic. Whether a line is solid or broken helps determine where passing is permitted.",
  },
  {
    id: "q36",
    question:
      "The vehicle ahead is turning left. When may you pass it on the right in New Jersey?",
    answers: [
      "Whenever you can fit on the shoulder",
      "When there is enough lawful roadway space and passing can be done safely without using the shoulder",
      "Only when your road has at least three lanes",
      "Whenever the driver ahead has slowed down",
    ],
    correctIndex: 1,
    explanation:
      "Passing a left-turning vehicle on the right is allowed when safe and there is sufficient roadway space. Do not use the shoulder. Some multilane roads also permit right-side passing.",
  },
  {
    id: "q37",
    question:
      "What should you do if your accelerator sticks while driving?",
    answers: [
      "Turn the ignition to the steering-lock position",
      "Shift to neutral, maintain steering control, and brake to a safe stop",
      "Pump the accelerator while maintaining speed",
      "Shift into reverse to slow the vehicle",
    ],
    correctIndex: 1,
    explanation:
      "Shift to neutral and bring the vehicle to a controlled stop in a safe place. Turn the engine off after stopping and get help. Never lock the steering while moving.",
  },
  {
    id: "q38",
    question:
      "What does a double solid yellow centerline mean for passing?",
    answers: [
      "Both directions may cross it to pass",
      "Only the faster-moving lane may cross it to pass",
      "Neither direction may cross it to pass",
      "Passing is allowed whenever no vehicle is visible",
    ],
    correctIndex: 2,
    explanation:
      "Do not cross a double solid yellow centerline to overtake another vehicle. The restriction applies in both directions.",
  },
  {
    id: "q39",
    question:
      "From a road with one regular travel lane in each direction, how should you prepare for a right turn?",
    answers: [
      "Begin from the left side of your lane",
      "Swing left before turning right",
      "Approach as close as practical to the right edge while checking for pedestrians and cyclists",
      "Straddle the centerline to make room",
    ],
    correctIndex: 2,
    explanation:
      "Signal in advance and approach from an appropriate right-side position. Check for pedestrians and cyclists, and do not swing wide into another lane.",
  },
  {
    id: "q40",
    question:
      "What is the primary risk of distracted driving?",
    answers: [
      "Higher fuel consumption",
      "Increased tire wear",
      "Reduced awareness and slower reaction time",
      "Overheating the engine",
    ],
    correctIndex: 2,
    explanation:
      "Distracted driving reduces awareness of the road and slows reaction time, increasing the risk of a crash.",
  },
  {
    id: "q41",
    question:
      "When parked facing downhill beside a curb, which way should you turn the front wheels?",
    answers: [
      "Straight ahead",
      "Away from the curb",
      "Toward the curb",
      "The direction does not matter if the engine is off",
    ],
    correctIndex: 2,
    explanation:
      "Turn the wheels toward the curb and set the parking brake. The curb helps prevent the vehicle from rolling into traffic if it moves.",
  },
  {
    id: "q42",
    question:
      "What does a pennant-shaped sign indicate?",
    answers: [
      "A school zone ahead",
      "A no-passing zone",
      "A divided highway begins",
      "A sharp curve warning",
    ],
    correctIndex: 1,
    explanation:
      "A pennant-shaped yellow sign marks the beginning of a no-passing zone.",
  },
  {
    id: "q43",
    question:
      "A stationary vehicle on the shoulder next to your lane has flashing lights. What does New Jersey's Move Over law require?",
    answers: [
      "Continue at the posted limit without changing lanes",
      "Move to a nonadjacent lane if safe; otherwise slow below the posted limit to a reasonable speed and be prepared to stop",
      "Stop in the travel lane in every situation",
      "Move over only if it is a police vehicle",
    ],
    correctIndex: 1,
    explanation:
      "Approach with caution and change lanes away when safe and lawful. If that is impossible or unsafe, slow below the posted limit to a speed appropriate for conditions and be ready to stop. The rule is not limited to police vehicles.",
  },
  {
    id: "q44",
    question:
      "Floodwater covers the road ahead and you cannot judge its depth. What should you do?",
    answers: [
      "Enter slowly and test your brakes afterward",
      "Turn around safely and use another route",
      "Follow a larger vehicle through the water",
      "Drive around a closure barrier if the water looks shallow",
    ],
    correctIndex: 1,
    explanation:
      "Do not enter floodwater or bypass road-closure barriers. Water can hide a washed-out road and can sweep vehicles away. Find a safe alternative route.",
  },
  {
    id: "q45",
    question:
      "A single solid white line separates two lanes traveling in the same direction. What does it generally indicate?",
    answers: [
      "Lane changes are encouraged",
      "Passing on the shoulder is permitted",
      "Changing lanes is discouraged; avoid unnecessary lane changes",
      "Traffic on the other side is traveling toward you",
    ],
    correctIndex: 2,
    explanation:
      "A single solid white lane line discourages lane changes. Double solid white lane lines prohibit crossing. Obey any additional signs or lane restrictions.",
  },
  {
    id: "q46",
    question:
      "After a minor collision with no injuries, your vehicle can be moved safely. What should you do?",
    answers: [
      "Leave without exchanging information if damage seems small",
      "Move out of traffic if safe, remain at the scene, and exchange information",
      "Keep the vehicle blocking traffic even when it is safe to move",
      "Agree not to report it regardless of the circumstances",
    ],
    correctIndex: 1,
    explanation:
      "Prevent another crash by moving to a safe location when possible. Stay at the scene, exchange required information, and notify police or file a report when required.",
  },
  {
    id: "q47",
    question:
      "What should you do before entering a modern roundabout?",
    answers: [
      "Assume entering traffic has priority",
      "Yield to traffic already circulating and enter when there is a safe gap",
      "Stop inside the roundabout to invite other vehicles in",
      "Enter beside a truck even if your lane is not clear",
    ],
    correctIndex: 1,
    explanation:
      "Slow down and yield to circulating traffic before entering a modern roundabout. Watch for pedestrians at crossings and follow lane signs and markings.",
  },
  {
    id: "q48",
    question:
      "What is the minimum age for a New Jersey automobile examination permit?",
    answers: [
      "15",
      "15 and a half",
      "16",
      "17",
    ],
    correctIndex: 3,
    explanation:
      "An automobile examination permit begins at age 17. The special learner permit is a separate pathway that can begin at 16 with approved driver training.",
  },
  {
    id: "q49",
    question:
      "An NJ probationary driver under 21 is not accompanied by a parent or guardian. What passenger limit applies?",
    answers: [
      "No passengers, including the driver's own children",
      "Unlimited passengers if everyone wears a seat belt",
      "The driver's dependents plus one additional passenger",
      "One passenger only, even if the driver has dependent children",
    ],
    correctIndex: 2,
    explanation:
      "Dependents plus one additional passenger are permitted. The exception requires a parent or guardian in the vehicle; another licensed adult does not satisfy that exception. A dependent can be the driver's child, not a sibling.",
  },
  {
    id: "q50",
    question:
      "Before backing out of a parking space, what should you do?",
    answers: [
      "Rely only on the backup camera",
      "Check around the vehicle, use mirrors, and look over your shoulders for people and vehicles",
      "Begin reversing as soon as the backup lights come on",
      "Check only the rearview mirror",
    ],
    correctIndex: 1,
    explanation:
      "Check for pedestrians, cyclists, vehicles, and obstacles before and while backing. Mirrors and cameras help, but do not replace looking around and checking blind spots.",
  },
]