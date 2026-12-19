// services/statsService.js - small calculations shared by Dashboard and Performance.
const { query } = require('../db');

// Tasks completed on each of the last 7 days (used by the weekly line chart)
async function getDailyCompleted(userId) {
  const result = await query(
    `SELECT DATEDIFF(DAY, CompletedAt, GETDATE()) AS DaysAgo, COUNT(*) AS Total
     FROM Tasks
     WHERE UserID = @userId AND Status = 'Completed'
       AND CompletedAt >= DATEADD(DAY, -6, CAST(GETDATE() AS DATE))
     GROUP BY DATEDIFF(DAY, CompletedAt, GETDATE())`,
    { userId }
  );

  const days = [];
  for (let i = 6; i >= 0; i--) {
    const date = new Date();
    date.setDate(date.getDate() - i);
    const found = result.recordset.find((row) => row.DaysAgo === i);
    days.push({
      label: date.toLocaleDateString('en-US', { weekday: 'short' }),
      completed: found ? found.Total : 0,
    });
  }
  return days;
}

module.exports = { getDailyCompleted };
