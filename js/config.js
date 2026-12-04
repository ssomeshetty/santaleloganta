/* ============================================================
   Santaleloganta – Admin configuration
   ------------------------------------------------------------
   The organizer/admin can edit these values at any time after
   deployment (just edit this file and push to GitHub Pages).
   Everything here is only a DEFAULT – the organizer can still
   change the budget, date, etc. while setting up each game.
   ============================================================ */
window.SANTA_CONFIG = {
  siteName: "Santaleloganta",
  tagline: "Secret Santa, made magical",

  // Default budget shown when a new game is created
  defaultBudget: 500,

  // Default currency symbol: "₹", "$", "€", "£" ...
  defaultCurrency: "₹",

  // Default language: "en" or "kn"
  defaultLanguage: "en",

  // Minimum number of participants required for a draw
  minParticipants: 3,

  // Optional: organiser's name / contact shown in footer (leave "" to hide)
  organiserName: "",

  // Snowfall intensity (0 = off, 1 = light, 2 = normal, 3 = blizzard)
  snowLevel: 2
};
