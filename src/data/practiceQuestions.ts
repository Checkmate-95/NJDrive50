// src/data/practiceQuestions.ts
// Independent NJ permit-study questions.
// Original q1–q50 retained from the December 6, 2026 version.
// Added q51–q100 checked against the official NJ Driver Manual on December 13, 2026.
// Preserves q1–q50 and adds q51–q100 for a 100-question bank.
// Optional source metadata is preserved by the existing shuffle utility.
// PDF page fragments refer to physical pages in the manual edition checked.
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
  source?: {
    title: string
    url: string
  }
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
  {
    "id": "q51",
    "question": "Two vehicles reach a multi-way stop at the same time. Which driver should yield?",
    "answers": [
      "The driver on the left yields to the driver on the right",
      "The driver on the right yields to the driver on the left",
      "The driver on the wider road always goes first",
      "The driver turning right always goes last"
    ],
    "correctIndex": 0,
    "explanation": "When arrival is simultaneous, yield to the vehicle on your right. Also yield to vehicles already stopped at the intersection and watch for pedestrians.",
    "source": {
      "title": "NJ Driver Manual — Chapter 4: Controlled intersections",
      "url": "https://www.nj.gov/mvc/pdf/license/drivermanual.pdf#page=69"
    }
  },
  {
    "id": "q52",
    "question": "You are turning left across the path of an oncoming vehicle going straight. What should you do?",
    "answers": [
      "Turn first if you signaled before the other vehicle arrived",
      "Yield to the oncoming vehicle before turning",
      "Turn first because you are crossing its lane",
      "Expect the oncoming vehicle to stop for your signal"
    ],
    "correctIndex": 1,
    "explanation": "A left-turning driver must yield to oncoming traffic. A turn signal communicates intent; it does not grant priority.",
    "source": {
      "title": "NJ Driver Manual — Chapter 4: Controlled intersections",
      "url": "https://www.nj.gov/mvc/pdf/license/drivermanual.pdf#page=69"
    }
  },
  {
    "id": "q53",
    "question": "When entering a public road from a private driveway, who must you yield to?",
    "answers": [
      "Only vehicles approaching from the left",
      "Only vehicles traveling faster than the speed limit",
      "All traffic on the main road",
      "Only vehicles already signaling a turn"
    ],
    "correctIndex": 2,
    "explanation": "Traffic on the main road has priority over a vehicle entering from a driveway. Check both directions and watch for people crossing the driveway.",
    "source": {
      "title": "NJ Driver Manual — Chapter 4: Uncontrolled intersections",
      "url": "https://www.nj.gov/mvc/pdf/license/drivermanual.pdf#page=70"
    }
  },
  {
    "id": "q54",
    "question": "When is a right turn at a red light permitted in New Jersey?",
    "answers": [
      "After slowing down and checking the nearest lane",
      "Only when another driver behind you sounds a horn",
      "Whenever the crossing roadway appears empty",
      "After a complete stop and yielding, unless a sign prohibits it"
    ],
    "correctIndex": 3,
    "explanation": "Unless prohibited by a No Turn on Red sign, stop completely and yield to traffic and pedestrians before turning. Check carefully for bicycles as well.",
    "source": {
      "title": "NJ Driver Manual — Chapter 4: Turning regulations",
      "url": "https://www.nj.gov/mvc/pdf/license/drivermanual.pdf#page=74"
    }
  },
  {
    "id": "q55",
    "question": "A white stop line is marked before an intersection. Where should you stop when required?",
    "answers": [
      "Behind the stop line",
      "With the front wheels resting on the line",
      "With the front bumper past the crosswalk",
      "At the center of the intersection"
    ],
    "correctIndex": 0,
    "explanation": "The stop line identifies where the vehicle should stop. Do not move into the pedestrian crossing to make the initial stop.",
    "source": {
      "title": "NJ Driver Manual — Chapter 4: Intersections",
      "url": "https://www.nj.gov/mvc/pdf/license/drivermanual.pdf#page=69"
    }
  },
  {
    "id": "q56",
    "question": "A steady yellow light follows green as you approach. What should you do?",
    "answers": [
      "Accelerate whenever the intersection appears clear",
      "Stop before entering unless you are too close to stop safely",
      "Stop abruptly even if you are already in the intersection",
      "Treat it as a flashing yellow and continue at normal speed"
    ],
    "correctIndex": 1,
    "explanation": "A steady yellow warns of the change to red. Stop if you can do so safely; if already in the intersection, continue through with caution.",
    "source": {
      "title": "NJ Driver Manual — Chapter 4: Stopping regulations",
      "url": "https://www.nj.gov/mvc/pdf/license/drivermanual.pdf#page=76"
    }
  },
  {
    "id": "q57",
    "question": "A police officer directs you to stop while the traffic signal is green. Which instruction applies?",
    "answers": [
      "Follow the green signal and continue",
      "Continue if other drivers do not stop",
      "Obey the officer and stop",
      "Wait for the officer to change the signal to red"
    ],
    "correctIndex": 2,
    "explanation": "An officer directing traffic can override traffic signals. Follow the officer’s instructions.",
    "source": {
      "title": "NJ Driver Manual — Chapter 11: Traffic control",
      "url": "https://www.nj.gov/mvc/pdf/license/drivermanual.pdf#page=213"
    }
  },
  {
    "id": "q58",
    "question": "What does a driver signal by extending the left arm straight out horizontally?",
    "answers": [
      "A right turn",
      "Slowing down or stopping",
      "Permission for another vehicle to pass",
      "A left turn"
    ],
    "correctIndex": 3,
    "explanation": "The standard left-turn hand signal is the left hand and arm straight out, visible to other road users.",
    "source": {
      "title": "NJ Driver Manual — Chapter 3: Driving signals",
      "url": "https://www.nj.gov/mvc/pdf/license/drivermanual.pdf#page=56"
    }
  },
  {
    "id": "q59",
    "question": "Which hand signal indicates a right turn from a motor vehicle?",
    "answers": [
      "Left hand and arm upward",
      "Left hand and arm straight out",
      "Left hand and arm downward",
      "Left hand moving in a circular motion"
    ],
    "correctIndex": 0,
    "explanation": "For a motor vehicle, the standard right-turn hand signal is the left hand and arm upward.",
    "source": {
      "title": "NJ Driver Manual — Chapter 3: Driving signals",
      "url": "https://www.nj.gov/mvc/pdf/license/drivermanual.pdf#page=56"
    }
  },
  {
    "id": "q60",
    "question": "What does a left arm pointed downward, with the palm facing rearward, indicate?",
    "answers": [
      "A left turn",
      "Slowing down or stopping",
      "A right turn",
      "A request for traffic behind to pass"
    ],
    "correctIndex": 1,
    "explanation": "The downward hand signal warns following road users that the vehicle is slowing or stopping.",
    "source": {
      "title": "NJ Driver Manual — Chapter 3: Driving signals",
      "url": "https://www.nj.gov/mvc/pdf/license/drivermanual.pdf#page=56"
    }
  },
  {
    "id": "q61",
    "question": "On a multilane highway, what do dashed white lane lines separate?",
    "answers": [
      "Opposing directions of traffic",
      "A shoulder that may be used for passing",
      "Traffic lanes traveling in the same direction",
      "A lane reserved only for emergency vehicles"
    ],
    "correctIndex": 2,
    "explanation": "Dashed white lines separate lanes on multilane highways. Before crossing a lane line, signal and check that the move is safe and otherwise lawful.",
    "source": {
      "title": "NJ Driver Manual — Chapter 11: Road markings",
      "url": "https://www.nj.gov/mvc/pdf/license/drivermanual.pdf#page=218"
    }
  },
  {
    "id": "q62",
    "question": "What do double solid white lane lines mean?",
    "answers": [
      "Change lanes only when traveling below the speed limit",
      "Cross only when passing a slower vehicle",
      "Cross whenever no vehicle is beside you",
      "Do not cross the lines to change lanes"
    ],
    "correctIndex": 3,
    "explanation": "Double solid white lines prohibit crossing between the lanes. They are more restrictive than a single solid white line.",
    "source": {
      "title": "NJ Driver Manual — Chapter 11: Road markings",
      "url": "https://www.nj.gov/mvc/pdf/license/drivermanual.pdf#page=218"
    }
  },
  {
    "id": "q63",
    "question": "A yellow centerline is solid on your side and dashed on the other side. May you cross it to pass?",
    "answers": [
      "No; the solid line on your side prohibits passing",
      "Yes, if the vehicle ahead is below the speed limit",
      "Yes, because the other side has a dashed line",
      "Only if you complete the pass within three seconds"
    ],
    "correctIndex": 0,
    "explanation": "The line on your side controls your passing movement. A dashed line on the opposite side does not authorize you to pass.",
    "source": {
      "title": "NJ Driver Manual — Chapter 11: Road markings",
      "url": "https://www.nj.gov/mvc/pdf/license/drivermanual.pdf#page=219"
    }
  },
  {
    "id": "q64",
    "question": "What does a round yellow sign with a railroad warning symbol indicate?",
    "answers": [
      "A railroad crossing begins at that exact sign",
      "A railroad crossing is ahead",
      "The road is closed to vehicles carrying passengers",
      "The road is reserved for trains and buses"
    ],
    "correctIndex": 1,
    "explanation": "The round yellow sign is an advance warning of a railroad crossing. Reduce speed as needed and look for crossing signals and trains.",
    "source": {
      "title": "NJ Driver Manual — Chapter 11: Traffic signs",
      "url": "https://www.nj.gov/mvc/pdf/license/drivermanual.pdf#page=216"
    }
  },
  {
    "id": "q65",
    "question": "When railroad warning lights are flashing, how far from the crossing must you stop at minimum?",
    "answers": [
      "5 feet",
      "10 feet",
      "15 feet",
      "50 feet"
    ],
    "correctIndex": 2,
    "explanation": "Stop at least 15 feet from the crossing when active warnings indicate a train. Keep the vehicle clear of the tracks.",
    "source": {
      "title": "NJ Driver Manual — Chapter 4: Railroad crossings",
      "url": "https://www.nj.gov/mvc/pdf/license/drivermanual.pdf#page=78"
    }
  },
  {
    "id": "q66",
    "question": "A railroad gate remains down after one train passes. What should you do?",
    "answers": [
      "Drive around the gate after checking for a second train",
      "Cross if a vehicle ahead crosses first",
      "Cross once the train is no longer visible",
      "Wait until the gates rise and all active warnings end"
    ],
    "correctIndex": 3,
    "explanation": "Never go around a lowered gate. More than one train may be approaching, and the warning devices must finish before you proceed.",
    "source": {
      "title": "NJ Driver Manual — Chapter 4: Railroad crossings",
      "url": "https://www.nj.gov/mvc/pdf/license/drivermanual.pdf#page=78"
    }
  },
  {
    "id": "q67",
    "question": "Unless directed otherwise by police or necessary to avoid a crash, parking within what distance of a fire hydrant is prohibited?",
    "answers": [
      "10 feet",
      "5 feet",
      "15 feet",
      "25 feet"
    ],
    "correctIndex": 0,
    "explanation": "The NJ Driver Manual lists a 10-foot no-parking distance from a fire hydrant. Also obey other parking restrictions and signs.",
    "source": {
      "title": "NJ Driver Manual — Chapter 4: Do not park",
      "url": "https://www.nj.gov/mvc/pdf/license/drivermanual.pdf#page=87"
    }
  },
  {
    "id": "q68",
    "question": "What no-parking distance does the NJ Driver Manual list for a crosswalk at an intersection?",
    "answers": [
      "Within 5 feet",
      "Within 25 feet",
      "Within 10 feet",
      "Within 15 feet"
    ],
    "correctIndex": 1,
    "explanation": "The manual lists a 25-foot restriction near an intersection crosswalk. Parking restrictions help preserve visibility for pedestrians and approaching drivers.",
    "source": {
      "title": "NJ Driver Manual — Chapter 4: Do not park",
      "url": "https://www.nj.gov/mvc/pdf/license/drivermanual.pdf#page=87"
    }
  },
  {
    "id": "q69",
    "question": "What no-parking distance does the NJ Driver Manual list for a stop sign?",
    "answers": [
      "Within 10 feet",
      "Within 15 feet",
      "Within 50 feet",
      "Within 25 feet"
    ],
    "correctIndex": 2,
    "explanation": "The manual lists 50 feet from a stop sign. Follow any additional posted or local parking restrictions.",
    "source": {
      "title": "NJ Driver Manual — Chapter 4: Do not park",
      "url": "https://www.nj.gov/mvc/pdf/license/drivermanual.pdf#page=87"
    }
  },
  {
    "id": "q70",
    "question": "When parking uphill beside a curb, which direction should the front wheels face?",
    "answers": [
      "Toward the curb",
      "Straight ahead",
      "Toward the curb only with an automatic transmission",
      "Away from the curb"
    ],
    "correctIndex": 3,
    "explanation": "For uphill parking beside a curb, turn the wheels away from the curb and set the parking brake. Do not confuse this with downhill curb parking.",
    "source": {
      "title": "NJ Driver Manual — Chapter 3: Parking",
      "url": "https://www.nj.gov/mvc/pdf/license/drivermanual.pdf#page=59"
    }
  },
  {
    "id": "q71",
    "question": "Which combination helps reduce the risk of hydroplaning?",
    "answers": [
      "Good tire tread and lower speed in standing water",
      "Higher tire wear and a constant highway speed",
      "Cruise control and driving close behind a larger vehicle",
      "Hard braking whenever the roadway looks wet"
    ],
    "correctIndex": 0,
    "explanation": "Worn tires and higher speeds increase hydroplaning risk. Slow down when heavy rain or standing water is present.",
    "source": {
      "title": "NJ Driver Manual — Chapter 5: Hydroplaning",
      "url": "https://www.nj.gov/mvc/pdf/license/drivermanual.pdf#page=99"
    }
  },
  {
    "id": "q72",
    "question": "A tire blows out while you are driving. What is the safest initial response?",
    "answers": [
      "Brake hard immediately and turn toward the shoulder",
      "Hold the wheel firmly, ease off the accelerator, and slow gradually",
      "Accelerate briefly to restore steering control",
      "Shift into park before the vehicle loses more speed"
    ],
    "correctIndex": 1,
    "explanation": "Keep the vehicle straight and avoid sudden braking. Gradually slow and move to a safe place off the road.",
    "source": {
      "title": "NJ Driver Manual — Chapter 5: Tire blowout",
      "url": "https://www.nj.gov/mvc/pdf/license/drivermanual.pdf#page=109"
    }
  },
  {
    "id": "q73",
    "question": "In an emergency stop with antilock brakes (ABS), how should you use the brake pedal?",
    "answers": [
      "Pump it rapidly to activate the ABS",
      "Release it whenever you feel the pedal pulse",
      "Apply firm, continuous pressure without pumping",
      "Use only the parking brake to avoid wheel lock"
    ],
    "correctIndex": 2,
    "explanation": "ABS regulates wheel lock automatically. Keep pressure on the brake and maintain steering control instead of pumping the pedal.",
    "source": {
      "title": "NJ Driver Manual — Chapter 5: Avoiding crashes",
      "url": "https://www.nj.gov/mvc/pdf/license/drivermanual.pdf#page=110"
    }
  },
  {
    "id": "q74",
    "question": "Where should the lap portion of a seat belt rest?",
    "answers": [
      "Across the middle of the abdomen",
      "Across the lower ribs",
      "Loose enough to move up onto the stomach",
      "Low across the hips, beneath the abdomen"
    ],
    "correctIndex": 3,
    "explanation": "A lap belt belongs low across the hips. Adjust it for a proper fit rather than wearing it across the abdomen.",
    "source": {
      "title": "NJ Driver Manual — Chapter 3: Seat belts",
      "url": "https://www.nj.gov/mvc/pdf/license/drivermanual.pdf#page=43"
    }
  },
  {
    "id": "q75",
    "question": "How should the shoulder portion of a seat belt be worn?",
    "answers": [
      "Across the collarbone and breastbone, away from the neck",
      "Under the arm to keep the neck clear",
      "Behind the back if the lap portion is fastened",
      "Across the neck to hold the upper body firmly"
    ],
    "correctIndex": 0,
    "explanation": "The shoulder belt should cross the upper body correctly. Wearing it under the arm or behind the back removes intended protection.",
    "source": {
      "title": "NJ Driver Manual — Chapter 3: Seat belts",
      "url": "https://www.nj.gov/mvc/pdf/license/drivermanual.pdf#page=43"
    }
  },
  {
    "id": "q76",
    "question": "What is a large truck’s no-zone?",
    "answers": [
      "A lane where trucks are prohibited",
      "An area where the truck driver cannot see your vehicle",
      "A place where only commercial vehicles may park",
      "The minimum stopping distance required for all vehicles"
    ],
    "correctIndex": 1,
    "explanation": "Large trucks have substantial blind spots. Avoid lingering beside or directly behind them where the driver cannot see you.",
    "source": {
      "title": "NJ Driver Manual — Chapter 8: Trucks, tractor-trailers, and buses",
      "url": "https://www.nj.gov/mvc/pdf/license/drivermanual.pdf#page=149"
    }
  },
  {
    "id": "q77",
    "question": "A truck swings left before making a right turn. What should you do?",
    "answers": [
      "Pass between the truck and the right curb",
      "Pull alongside to make your vehicle easier to see",
      "Stay back and give it room to complete the turn",
      "Assume its turn signal is wrong and pass on the right"
    ],
    "correctIndex": 2,
    "explanation": "A large truck may need a wide path for a right turn. A vehicle beside the truck can be trapped in its blind spot or turning path.",
    "source": {
      "title": "NJ Driver Manual — Chapter 8: Truck turning space",
      "url": "https://www.nj.gov/mvc/pdf/license/drivermanual.pdf#page=151"
    }
  },
  {
    "id": "q78",
    "question": "On a single-lane road, what passing clearance does NJ’s Safe Passing Law require for a bicyclist when space permits?",
    "answers": [
      "At least one foot",
      "At least two feet",
      "Exactly one vehicle width in every circumstance",
      "At least four feet"
    ],
    "correctIndex": 3,
    "explanation": "Pass with due caution and at least four feet on a single-lane road when possible. If that space is unavailable, slow to 25 mph and be prepared to stop until passing is safe; obey a lower posted limit.",
    "source": {
      "title": "NJ Driver Manual — Chapter 8: Safe Passing Law",
      "url": "https://www.nj.gov/mvc/pdf/license/drivermanual.pdf#page=148"
    }
  },
  {
    "id": "q79",
    "question": "A motorcycle is using a travel lane. May you share that lane beside it with your car?",
    "answers": [
      "No; allow the motorcycle the full lane",
      "Yes, if the motorcycle stays near one edge",
      "Yes, when both vehicles are below 25 mph",
      "Only if the motorcycle is traveling straight"
    ],
    "correctIndex": 0,
    "explanation": "A motorcycle needs a full lane to operate safely. Do not crowd it or drive alongside it within the same lane.",
    "source": {
      "title": "NJ Driver Manual — Chapter 10: Sharing lanes",
      "url": "https://www.nj.gov/mvc/pdf/license/drivermanual.pdf#page=192"
    }
  },
  {
    "id": "q80",
    "question": "After passing a truck, when should you move back in front of it?",
    "answers": [
      "As soon as your rear bumper passes its front bumper",
      "When its whole front is visible in your rearview mirror and the lane change is safe",
      "When you can see one of its headlights in a side mirror",
      "Immediately after signaling, regardless of the gap"
    ],
    "correctIndex": 1,
    "explanation": "Give a truck sufficient room before returning to its lane. Signal and avoid cutting into the space it needs to stop.",
    "source": {
      "title": "NJ Driver Manual — Chapter 8: Front no-zone",
      "url": "https://www.nj.gov/mvc/pdf/license/drivermanual.pdf#page=151"
    }
  },
  {
    "id": "q81",
    "question": "What do orange diamond-shaped signs generally warn about?",
    "answers": [
      "Permanent speed limits",
      "Motorist services",
      "Construction or maintenance conditions",
      "Recreation areas"
    ],
    "correctIndex": 2,
    "explanation": "Orange work-zone signs can warn of lane shifts, flaggers, uneven pavement, and detours. Follow the temporary traffic pattern.",
    "source": {
      "title": "NJ Driver Manual — Chapter 11: Traffic signs",
      "url": "https://www.nj.gov/mvc/pdf/license/drivermanual.pdf#page=216"
    }
  },
  {
    "id": "q82",
    "question": "What do blue rectangular or square road signs generally identify?",
    "answers": [
      "Construction hazards",
      "No-passing zones",
      "Public recreation areas",
      "Motorist services and information"
    ],
    "correctIndex": 3,
    "explanation": "Blue signs commonly identify services and information useful to motorists. Learn sign colors as well as shapes.",
    "source": {
      "title": "NJ Driver Manual — Chapter 11: Traffic signs",
      "url": "https://www.nj.gov/mvc/pdf/license/drivermanual.pdf#page=216"
    }
  },
  {
    "id": "q83",
    "question": "What information is generally shown on brown road signs?",
    "answers": [
      "Public recreation and scenic guidance",
      "Mandatory speed limits",
      "Construction detours",
      "Hospital and fuel services"
    ],
    "correctIndex": 0,
    "explanation": "Brown signs guide motorists to recreation and scenic destinations. They are distinct from blue service signs and orange work-zone warnings.",
    "source": {
      "title": "NJ Driver Manual — Chapter 11: Traffic signs",
      "url": "https://www.nj.gov/mvc/pdf/license/drivermanual.pdf#page=216"
    }
  },
  {
    "id": "q84",
    "question": "What is the general purpose of green rectangular road signs?",
    "answers": [
      "Temporary construction warnings",
      "Direction guidance",
      "Parking prohibitions",
      "Railroad crossing warnings"
    ],
    "correctIndex": 1,
    "explanation": "Green signs provide direction guidance. Always combine that information with safe lane positioning and other traffic controls.",
    "source": {
      "title": "NJ Driver Manual — Chapter 11: Traffic signs",
      "url": "https://www.nj.gov/mvc/pdf/license/drivermanual.pdf#page=216"
    }
  },
  {
    "id": "q85",
    "question": "An inverted red-and-white triangular sign has which meaning?",
    "answers": [
      "Stop",
      "School crossing",
      "Yield",
      "No passing"
    ],
    "correctIndex": 2,
    "explanation": "The downward-pointing triangular sign is a Yield sign. Slow and give way as necessary, stopping when required to avoid a conflict.",
    "source": {
      "title": "NJ Driver Manual — Chapter 11: Traffic signs",
      "url": "https://www.nj.gov/mvc/pdf/license/drivermanual.pdf#page=216"
    }
  },
  {
    "id": "q86",
    "question": "A five-sided school warning sign alerts you to what kind of area?",
    "answers": [
      "A railroad crossing",
      "A no-passing zone",
      "A divided highway entrance",
      "A school area or school crossing"
    ],
    "correctIndex": 3,
    "explanation": "The pentagon shape is associated with school signs. Watch for children and follow the posted controls.",
    "source": {
      "title": "NJ Driver Manual — Chapter 11: Traffic signs",
      "url": "https://www.nj.gov/mvc/pdf/license/drivermanual.pdf#page=216"
    }
  },
  {
    "id": "q87",
    "question": "What does a white X-shaped crossbuck identify?",
    "answers": [
      "A railroad crossing",
      "A lane reserved for buses",
      "A road closed to all vehicles",
      "A no-passing zone"
    ],
    "correctIndex": 0,
    "explanation": "A crossbuck marks a railroad crossing. Look for approaching trains and obey any active crossing signals or gates.",
    "source": {
      "title": "NJ Driver Manual — Chapter 11: Traffic signs",
      "url": "https://www.nj.gov/mvc/pdf/license/drivermanual.pdf#page=216"
    }
  },
  {
    "id": "q88",
    "question": "Which method actually allows the body to become sober after drinking?",
    "answers": [
      "Drinking coffee before driving",
      "Allowing time for the body to process alcohol",
      "Taking a cold shower",
      "Eating a large meal after the last drink"
    ],
    "correctIndex": 1,
    "explanation": "Coffee, food, and cold showers do not remove alcohol from the body. Arrange sober transportation rather than relying on a quick remedy.",
    "source": {
      "title": "NJ Driver Manual — Chapter 6: Alcohol and driving",
      "url": "https://www.nj.gov/mvc/pdf/license/drivermanual.pdf#page=116"
    }
  },
  {
    "id": "q89",
    "question": "Which serving contains about the same alcohol as 12 ounces of regular beer?",
    "answers": [
      "5 ounces of 80-proof liquor",
      "12 ounces of wine",
      "1.5 ounces of 80-proof liquor",
      "One pint of liquor"
    ],
    "correctIndex": 2,
    "explanation": "The manual compares 12 ounces of beer, 5 ounces of wine, and 1.5 ounces of 80-proof liquor. Drink size and strength matter; no alcoholic drink is safe to combine with driving.",
    "source": {
      "title": "NJ Driver Manual — Chapter 6: Alcoholic beverages",
      "url": "https://www.nj.gov/mvc/pdf/license/drivermanual.pdf#page=117"
    }
  },
  {
    "id": "q90",
    "question": "What does New Jersey’s implied-consent rule concern?",
    "answers": [
      "Permission for any licensed person to borrow your vehicle",
      "Permission to search any vehicle at any time",
      "A promise that insurance will cover every collision",
      "A breath test following an arrest for an intoxicated-driving offense"
    ],
    "correctIndex": 3,
    "explanation": "Using NJ roadways carries implied consent to the described breath testing. Refusing a required test can carry separate consequences.",
    "source": {
      "title": "NJ Driver Manual — Chapter 7: Breath test",
      "url": "https://www.nj.gov/mvc/pdf/license/drivermanual.pdf#page=129"
    }
  },
  {
    "id": "q91",
    "question": "What should you understand about combining alcohol with medication before driving?",
    "answers": [
      "The combination can impair driving; do not mix them",
      "A prescription cancels the effects of alcohol",
      "An over-the-counter label means the combination is safe",
      "Food makes the combination safe for short trips"
    ],
    "correctIndex": 0,
    "explanation": "Alcohol and medications can affect driving skills. The manual advises against mixing them and recommends professional guidance on medicine-related impairment.",
    "source": {
      "title": "NJ Driver Manual — Chapter 6: Drugs and driving",
      "url": "https://www.nj.gov/mvc/pdf/license/drivermanual.pdf#page=119"
    }
  },
  {
    "id": "q92",
    "question": "Where must an under-21 GDL driver display the required red reflective decals?",
    "answers": [
      "On the rear window only",
      "On the top left corners of both front and rear license plates",
      "On the front license plate only",
      "On the driver-side door and rear bumper"
    ],
    "correctIndex": 1,
    "explanation": "The manual requires two visible red reflective decals for under-21 permit and probationary drivers: one on each license plate in the specified corner.",
    "source": {
      "title": "NJ Driver Manual — Chapter 1: GDL decals",
      "url": "https://www.nj.gov/mvc/pdf/license/drivermanual.pdf#page=21"
    }
  },
  {
    "id": "q93",
    "question": "After completing the probationary driving period, does a probationary license automatically become a basic license?",
    "answers": [
      "Yes; the card becomes a basic license on its own",
      "Yes; removal of the red decals completes the upgrade",
      "No; the driver must complete the MVC upgrade process",
      "Only if the driver has never driven after dark"
    ],
    "correctIndex": 2,
    "explanation": "Completing the required period does not itself change the license. Follow MVC’s upgrade process when eligible and continue observing applicable restrictions.",
    "source": {
      "title": "NJ Driver Manual — Chapter 1: GDL upgrade requirements",
      "url": "https://www.nj.gov/mvc/pdf/license/drivermanual.pdf#page=21"
    }
  },
  {
    "id": "q94",
    "question": "At what age can a New Jersey special learner permit pathway begin with approved driver training?",
    "answers": [
      "15",
      "17",
      "18",
      "16"
    ],
    "correctIndex": 3,
    "explanation": "The special learner pathway can begin at 16 with approved training and other requirements. The automobile examination permit is a separate pathway beginning at 17.",
    "source": {
      "title": "NJ Driver Manual — Chapter 1: Special learner permit",
      "url": "https://www.nj.gov/mvc/pdf/license/drivermanual.pdf#page=21"
    }
  },
  {
    "id": "q95",
    "question": "A work-zone sign directs you into a shifted lane. How should you respond?",
    "answers": [
      "Follow the temporary signs, control speed, and leave room ahead",
      "Use the old lane markings even when signs direct a change",
      "Maintain your usual speed until you reach the workers",
      "Pass vehicles that slow for the new lane pattern"
    ],
    "correctIndex": 0,
    "explanation": "Work-zone signs warn of changed conditions. Follow temporary controls, watch for workers, and allow space to react.",
    "source": {
      "title": "NJ Driver Manual — Chapter 11: Road work signs",
      "url": "https://www.nj.gov/mvc/pdf/license/drivermanual.pdf#page=217"
    }
  },
  {
    "id": "q96",
    "question": "How soon must a New Jersey motorist report an address change to MVC?",
    "answers": [
      "Within two weeks",
      "Within one week",
      "Within 30 days",
      "Only when renewing the license"
    ],
    "correctIndex": 1,
    "explanation": "The manual requires reporting an address change within one week after moving, including a move out of New Jersey.",
    "source": {
      "title": "NJ Driver Manual — Chapter 1: Driver licensing laws",
      "url": "https://www.nj.gov/mvc/pdf/license/drivermanual.pdf#page=6"
    }
  },
  {
    "id": "q97",
    "question": "How soon must a motorist report a legal name change to MVC?",
    "answers": [
      "Within one week",
      "Within 60 days",
      "Within two weeks",
      "Only at the next license renewal"
    ],
    "correctIndex": 2,
    "explanation": "A legal name change must be reported within two weeks. MVC requires appropriate documentation for a name change.",
    "source": {
      "title": "NJ Driver Manual — Chapter 1: Driver licensing laws",
      "url": "https://www.nj.gov/mvc/pdf/license/drivermanual.pdf#page=6"
    }
  },
  {
    "id": "q98",
    "question": "You move to New Jersey with a valid non-commercial license from another state. When must you apply for an NJ license?",
    "answers": [
      "Within 90 days, even if the current license expires first",
      "Only when the out-of-state license expires",
      "Within one year of registering a vehicle",
      "Within 60 days or before the current license expires, whichever is sooner"
    ],
    "correctIndex": 3,
    "explanation": "The transfer deadline for a valid non-commercial out-of-state license is 60 days or the existing expiration date, whichever comes first. CDL deadlines differ.",
    "source": {
      "title": "NJ Driver Manual — Chapter 1: Driver licensing laws",
      "url": "https://www.nj.gov/mvc/pdf/license/drivermanual.pdf#page=6"
    }
  },
  {
    "id": "q99",
    "question": "Which documents must a motorist carry when operating a vehicle in New Jersey?",
    "answers": [
      "Valid driving credentials, vehicle registration, and insurance card",
      "A license and vehicle title only",
      "A license and the most recent fuel receipt",
      "Vehicle registration and proof of purchase only"
    ],
    "correctIndex": 0,
    "explanation": "Carry a valid license, probationary license, or validated permit as applicable, plus registration and insurance cards. Permit holders must also meet supervision requirements.",
    "source": {
      "title": "NJ Driver Manual — Chapter 1: Driver licensing laws",
      "url": "https://www.nj.gov/mvc/pdf/license/drivermanual.pdf#page=6"
    }
  },
  {
    "id": "q100",
    "question": "What does a white diamond marking in a lane generally identify?",
    "answers": [
      "A lane where all passing is prohibited",
      "A high-occupancy vehicle lane with posted eligibility rules",
      "A lane reserved for right turns only",
      "An emergency stopping area"
    ],
    "correctIndex": 1,
    "explanation": "White diamond markings identify HOV lanes. Read the signs for eligible vehicles, occupancy requirements, and operating hours.",
    "source": {
      "title": "NJ Driver Manual — Chapter 11: Road markings",
      "url": "https://www.nj.gov/mvc/pdf/license/drivermanual.pdf#page=219"
    }
  },
]
