// Comprehensive English -> Telugu dictionary for FoodBridge UI
// Covers navigation, portal headers, descriptions, stat cards, buttons, forms, and empty states.

export const TELUGU_UI_DICT: Record<string, string> = {
  // Navigation & Portals
  Dashboard: 'డాష్‌బోర్డ్',
  'Create Donation': 'దానం సృష్టించండి',
  'My Donations': 'నా దానాలు',
  'Available Food': 'అందుబాటులో ఉన్న ఆహారం',
  Accepted: 'ఆమోదించబడినవి',
  Verification: 'ధృవీకరణ',
  'Pickup Tasks': 'పికప్ పనులు',
  'History & Rewards': 'చరిత్ర & రివార్డులు',
  Analytics: 'విశ్లేషణలు',
  'NGO Verification': 'NGO ధృవీకరణ',
  Users: 'వినియోగదారులు',
  Monitoring: 'పర్యవేక్షణ',
  'AI Testing': 'AI పరీక్ష',
  'QA Dashboard': 'QA డాష్‌బోర్డ్',
  Notifications: 'నోటిఫికేషన్లు',
  'Profile & Settings': 'ప్రొఫైల్ & సెట్టింగ్స్',
  'Sign Out': 'సైన్ అవుట్',
  'ADMIN PORTAL': 'అడ్మిన్ పోర్టల్',
  'DONOR PORTAL': 'దాత పోర్టల్',
  'NGO PORTAL': 'NGO పోర్టల్',
  'VOLUNTEER PORTAL': 'వాలంటీర్ పోర్టల్',
  'Connected to Supabase Live': 'సుపాబేస్ లైవ్‌కు కనెక్ట్ చేయబడింది',
  'Local Interactive Sandbox (Set VITE_SUPABASE_URL in .env for live DB)': 'లోకల్ ఇంటరాక్టివ్ శాండ్‌బాక్స్',

  // Admin Analytics & Overview
  'Admin Analytics & Overview': 'అడ్మిన్ విశ్లేషణలు & సమగ్ర వీక్షణ',
  'Real-time platform metrics computed directly from database records.':
    'డేటాబేస్ రికార్డుల నుండి నేరుగా గణించబడిన రియల్-టైమ్ ప్లాట్‌ఫారమ్ గణాంకాలు.',
  'Last 7d': 'గత 7 రోజులు',
  'Last 30d': 'గత 30 రోజులు',
  'Last 90d': 'గత 90 రోజులు',
  'Registered Users': 'నమోదైన వినియోగదారులు',
  'REGISTERED USERS': 'నమోదైన వినియోగదారులు',
  'Verified NGOs': 'ధృవీకరించబడిన NGOలు',
  'VERIFIED NGOS': 'ధృవీకరించబడిన NGOలు',
  'Pending Verifications': 'పెండింగ్ ధృవీకరణలు',
  'PENDING VERIFICATIONS': 'పెండింగ్ ధృవీకరణలు',
  'Total Donations': 'మొత్తం దానాలు',
  'TOTAL DONATIONS': 'మొత్తం దానాలు',
  'Food Saved (kg)': 'ఆదా చేసిన ఆహారం (కిలోలు)',
  'FOOD SAVED (KG)': 'ఆదా చేసిన ఆహారం (కిలోలు)',
  'Meals Shared': 'పంపిణీ చేసిన భోజనాలు',
  'MEALS SHARED': 'పంపిణీ చేసిన భోజనాలు',
  'No platform activity available yet.': 'ఇంకా ప్లాట్‌ఫారమ్ కార్యకలాపాలు అందుబాటులో లేవు.',
  'Analytics charts will populate automatically once donors create donations and NGOs accept them.':
    'దాతలు దానాలు సృష్టించి, NGOలు ఆమోదించిన తర్వాత విశ్లేషణ చార్ట్‌లు స్వయంచాలకంగా కనిపిస్తాయి.',

  // Admin Pages
  'NGO Verification Queue': 'NGO ధృవీకరణ జాబితా',
  'User Management': 'వినియోగదారుల నిర్వహణ',
  'Search, filter, and manage Donors, NGOs, Volunteers, and Admins.':
    'దాతలు, NGOలు, వాలంటీర్లు మరియు అడ్మిన్లను శోధించండి, ఫిల్టర్ చేయండి మరియు నిర్వహించండి.',
  'All Roles': 'అన్ని పాత్రలు',
  Donors: 'దాతలు',
  NGOs: 'NGOలు',
  Volunteers: 'వాలంటీర్లు',
  Admins: 'అడ్మిన్లు',
  Name: 'పేరు',
  Email: 'ఇమెయిల్',
  Role: 'పాత్ర',
  Status: 'స్థితి',
  Action: 'చర్య',
  Active: 'సక్రియం',
  Suspended: 'సస్పెండ్ చేయబడింది',
  Suspend: 'సస్పెండ్ చేయండి',
  Restore: 'పునరుద్ధరించండి',
  'Admin AI Recognition Test Suite': 'అడ్మిన్ AI గుర్తింపు పరీక్ష సూట్',
  'Upload real labelled test photographs to measure two-stage AI accuracy, false positives, and rejection rates.':
    'రెండు-దశల AI ఖచ్చితత్వాన్ని కొలవడానికి లేబుల్ చేసిన పరీక్ష ఫోటోలను అప్‌లోడ్ చేయండి.',
  'Train PWA AI on Uploaded': 'అప్‌లోడ్ చేసిన వాటిపై PWA AI శిక్షణ',
  'Re-run Uploaded Tests': 'పరీక్షలను మళ్లీ అమలు చేయండి',
  'Select Photo': 'ఫోటో ఎంచుకోండి',
  'Live QA & 100-Agent Testing Dashboard': 'లైవ్ QA & 100-ఏజెంట్ పరీక్షా డాష్‌బోర్డ్',
  'Refresh Results': 'ఫలితాలను రిఫ్రెష్ చేయండి',

  // Donor Portal
  'Donor Dashboard': 'దాత డాష్‌బోర్డ్',
  'Donate Surplus Food': 'మిగులు ఆహారాన్ని దానం చేయండి',
  'Publish surplus food for verified NGOs nearby.': 'సమీపంలోని ధృవీకరించబడిన NGOల కోసం మిగులు ఆహారాన్ని ప్రచురించండి.',
  'Publish Donation': 'దానాన్ని ప్రచురించండి',
  'My Surplus Donations': 'నా మిగులు దానాలు',
  'Track active, accepted, and completed food donations.': 'సక్రియ, ఆమోదించబడిన మరియు పూర్తయిన ఆహార దానాలను ట్రాక్ చేయండి.',

  // NGO Portal
  'NGO Dashboard': 'NGO డాష్‌బోర్డ్',
  'Browse Available Donations': 'అందుబాటులో ఉన్న దానాలను చూడండి',
  'Search and filter surplus food donations near your organisation.':
    'మీ సంస్థ సమీపంలో ఉన్న మిగులు ఆహార దానాలను శోధించండి మరియు ఫిల్టర్ చేయండి.',
  'All Categories': 'అన్ని వర్గాలు',
  'Best Match': 'ఉత్తమ సరిపోలిక',
  Nearest: 'సమీపంలోనివి',
  Newest: 'కొత్తవి',
  'Accept Donation': 'దానాన్ని ఆమోదించండి',
  'No food donations are currently available nearby.': 'ప్రస్తుతం సమీపంలో ఆహార దానాలు అందుబాటులో లేవు.',
  'Try expanding your distance filter or check back when donors post new surplus food.':
    'దూరం ఫిల్టర్‌ను పెంచి చూడండి లేదా కొత్త దానాలు వచ్చినప్పుడు మళ్లీ తనిఖీ చేయండి.',

  // Volunteer Portal
  'Volunteer Dashboard': 'వాలంటీర్ డాష్‌బోర్డ్',
  'Pickup & Delivery Tasks': 'పికప్ & డెలివరీ పనులు',
  'Accept nearby food rescues, navigate via OpenStreetMap, and verify delivery with OTP.':
    'సమీపంలోని ఆహార పికప్‌లను స్వీకరించండి, మ్యాప్ ద్వారా నావిగేట్ చేయండి మరియు OTPతో డెలివరీని ధృవీకరించండి.',
  'Enable My Location': 'నా లొకేషన్ ఆన్ చేయండి',
  'Location Active': 'లొకేషన్ సక్రియంగా ఉంది',
  'Start Pickup Navigation': 'పికప్ నావిగేషన్ ప్రారంభించండి',
  'Release Task': 'పనిని విడుదల చేయండి',
  'Navigate to Donor': 'దాత వద్దకు నావిగేట్ చేయండి',
  'Navigate to NGO': 'NGO వద్దకు నావిగేట్ చేయండి',

  // Profile & Notifications
  'Manage your account details and report safety concerns.':
    'మీ ఖాతా వివరాలను నిర్వహించండి మరియు భద్రతా సమస్యలను నివేదించండి.',
  'Role Profile Details': 'పాత్ర ప్రొఫైల్ వివరాలు',
  'Report Issue or Food Safety Concern': 'సమస్య లేదా ఆహార భద్రతా ఫిర్యాదు నమోదు చేయండి',
  'Mark all read': 'అన్నింటినీ చదివినట్లు గుర్తించండి',
};
