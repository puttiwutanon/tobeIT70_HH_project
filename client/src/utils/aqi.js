export const getAQILevel = (pm25) => {
  if (pm25 < 10) return { level: 1, label: 'Good', color: '#4caf50' };
  if (pm25 < 25) return { level: 2, label: 'Fair', color: '#8bc34a' };
  if (pm25 < 50) return { level: 3, label: 'Moderate', color: '#ffeb3b' };
  if (pm25 < 75) return { level: 4, label: 'Poor', color: '#ff9800' };
  return { level: 5, label: 'Very Poor', color: '#f44336' };
};