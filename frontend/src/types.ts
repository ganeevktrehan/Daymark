
export type Course = {
    id: number;
    code: string;
    name: string;
    difficulty: number;
    color: string;
    start_date?: string | null;
    end_date?: string | null;
  };
  
  export type Task = {
    id: number;
    title: string;
    category: string;
    priority: string;
    due_date: string | null;
    completed: boolean;
    course_id: number | null;
  };
  
  export type StudySession = {
    id: number;
    course_id: number;
    plan_id: string;
    exam_date: string;
    scheduled_date: string;
    topic: string;
    title: string;
    minutes: number;
    completed: boolean;
  };
  