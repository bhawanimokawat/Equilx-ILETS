import { Users, ChartNoAxesCombined, UserRound, CircleCheck, ClipboardList, Video, CreditCard, BookOpen } from "lucide-react";

export const students = [
  { name: "Riya Sharma", batch: "Batch A", date: "Oct 25", band: "7.5" },
  { name: "Aman Verma", batch: "Batch B", date: "Oct 24", band: "6.0" },
  { name: "Sneha Patel", batch: "Batch A", date: "Oct 22", band: "8.0" },
  { name: "Karan Singh", batch: "Batch C", date: "Oct 20", band: "6.5" },
  { name: "Priya Mehta", batch: "Batch B", date: "Oct 18", band: "7.0" },
];

export const trainers = [
  { name: "Aman Sharma", initials: "AS", students: 48, batches: 4, completion: 82 },
  { name: "Pooja Gupta", initials: "PG", students: 36, batches: 3, completion: 78 },
  { name: "Rahul Kumar", initials: "RK", students: 28, batches: 2, completion: 80 },
  { name: "Neha Singh", initials: "NS", students: 24, batches: 3, completion: 71 },
  { name: "Vikram Patel", initials: "VP", students: 20, batches: 2, completion: 85 },
];

export const activities = [
  {
    title: "New assignment created",
    detail: "Reading Practice Test - Batch A",
    time: "2 hours ago",
    icon: ClipboardList,
    color: "rose",
  },
  {
    title: "5 new students enrolled",
    detail: "From website and lead form",
    time: "4 hours ago",
    icon: Users,
    color: "blue",
  },
  {
    title: "Writing test graded",
    detail: "Aman Verma - Task 2",
    time: "6 hours ago",
    icon: BookOpen,
    color: "purple",
  },
  {
    title: "Live speaking session completed",
    detail: "Riya Sharma",
    time: "7 hours ago",
    icon: Video,
    color: "green",
  },
  {
    title: "Payment received",
    detail: "₹12,000 - 6 Months Plan",
    time: "1 day ago",
    icon: CreditCard,
    color: "orange",
  },
];

export const stats = [
  {
    title: "Total Students",
    value: "248",
    change: "12%",
    subtitle: "from last month",
    icon: Users,
    color: "rose",
    points: "0,38 30,31 55,35 83,23 110,28 138,18 164,24 194,11 220,15 250,2",
  },
  {
    title: "Average Band Score",
    value: "6.8",
    change: "0.4",
    subtitle: "from last month",
    icon: ChartNoAxesCombined,
    color: "purple",
    points: "0,39 30,32 55,35 83,24 110,19 138,29 164,23 194,13 220,17 250,3",
  },
  {
    title: "Active Trainers",
    value: "12",
    change: "2",
    subtitle: "from last month",
    icon: UserRound,
    color: "blue",
    points: "0,39 30,31 55,35 83,24 110,18 138,27 164,22 194,12 220,16 250,3",
  },
  {
    title: "Assignment Completion",
    value: "76%",
    change: "8%",
    subtitle: "from last month",
    icon: CircleCheck,
    color: "green",
    points: "0,39 30,31 55,35 83,21 110,27 138,18 164,24 194,11 220,16 250,2",
  },
];

export const colorStyles = {
  rose: {
    icon: "bg-rose-50 text-rose-500 dark:bg-rose-500/15 dark:text-rose-400",
    line: "#FF3864",
    fill: "#FF3864",
  },
  purple: {
    icon: "bg-purple-50 text-purple-600 dark:bg-purple-500/15 dark:text-purple-400",
    line: "#A044FF",
    fill: "#A044FF",
  },
  blue: {
    icon: "bg-blue-50 text-blue-500 dark:bg-blue-500/15 dark:text-blue-400",
    line: "#2995FF",
    fill: "#2995FF",
  },
  green: {
    icon: "bg-emerald-50 text-emerald-500 dark:bg-emerald-500/15 dark:text-emerald-400",
    line: "#06C99A",
    fill: "#06C99A",
  },
  orange: {
    icon: "bg-orange-50 text-orange-500 dark:bg-orange-500/15 dark:text-orange-400",
    line: "#FF9D35",
    fill: "#FF9D35",
  },
};

// KPI Card
