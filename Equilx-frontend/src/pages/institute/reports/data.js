

export const studentsData = [
  { name: "Aarav Sharma", batch: "Batch A", band: 7.5, attendance: 94, assignments: 92, status: "On Track" },
  { name: "Priya Verma", batch: "Batch B", band: 8.0, attendance: 97, assignments: 96, status: "Excellent" },
  { name: "Rohan Gupta", batch: "Batch A", band: 6.0, attendance: 78, assignments: 65, status: "Needs Attention" },
  { name: "Ananya Singh", batch: "Batch C", band: 7.0, attendance: 89, assignments: 88, status: "On Track" },
  { name: "Kabir Mehta", batch: "Batch B", band: 6.5, attendance: 84, assignments: 75, status: "On Track" },
  { name: "Ishita Jain", batch: "Batch C", band: 8.5, attendance: 98, assignments: 100, status: "Excellent" },
  { name: "Arjun Patel", batch: "Batch A", band: 5.5, attendance: 68, assignments: 52, status: "Needs Attention" },
  { name: "Meera Joshi", batch: "Batch B", band: 7.5, attendance: 92, assignments: 90, status: "Excellent" },
];

export const batchData = [
  { name: "Batch A", students: 32, band: 7.0, completion: 78, attendance: 86 },
  { name: "Batch B", students: 28, band: 7.5, completion: 91, attendance: 93 },
  { name: "Batch C", students: 24, band: 7.2, completion: 84, attendance: 89 },
  { name: "Batch D", students: 20, band: 6.8, completion: 72, attendance: 81 },
];

export const trainerData = [
  { name: "Aman Sharma", initials: "AS", students: 32, band: 7.4, completion: 92, rating: 4.9 },
  { name: "Pooja Gupta", initials: "PG", students: 28, band: 7.8, completion: 96, rating: 4.8 },
  { name: "Rahul Kumar", initials: "RK", students: 24, band: 7.1, completion: 85, rating: 4.7 },
  { name: "Neha Singh", initials: "NS", students: 20, band: 7.6, completion: 90, rating: 4.9 },
];

export const monthlyData = [
  { month: "May", score: 6.1, completion: 65 },
  { month: "Jun", score: 6.3, completion: 70 },
  { month: "Jul", score: 6.5, completion: 74 },
  { month: "Aug", score: 6.8, completion: 79 },
  { month: "Sep", score: 7.0, completion: 84 },
  { month: "Oct", score: 7.3, completion: 89 },
];

export const statusStyles = {
  Excellent:
    "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400",
  "On Track":
    "bg-blue-50 text-blue-600 dark:bg-blue-500/10 dark:text-blue-400",
  "Needs Attention":
    "bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-400",
};

