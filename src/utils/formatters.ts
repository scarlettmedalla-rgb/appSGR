export function formatDateShort(isoOrDate?: string): string {
  if (!isoOrDate) return 'Sin fecha';
  const parsed = new Date(
    isoOrDate.length === 10 ? `${isoOrDate}T12:00:00` : isoOrDate,
  );
  if (Number.isNaN(parsed.getTime())) {
    return isoOrDate;
  }
  return parsed.toLocaleDateString('es-CL', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(isoDate?: string): string {
  if (!isoDate) return 'Sin registro';
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) {
    return isoDate;
  }
  return parsed.toLocaleDateString('es-CL', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return 'Tamaño desconocido';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function computeProgressPercent(current: number, goal: number): number {
  if (goal <= 0) return 0;
  const raw = Math.round((current / goal) * 100);
  return Math.max(0, Math.min(100, raw));
}

export function getGreetingByHour(date = new Date()): string {
  const hour = date.getHours();
  if (hour >= 5 && hour < 12) return 'Buenos días';
  if (hour >= 12 && hour < 20) return 'Buenas tardes';
  return 'Buenas noches';
}

export function getGreetingMeta(date = new Date()): {
  timeGreeting: string;
  welcomePhrase: string;
} {
  const hour = date.getHours();
  if (hour >= 5 && hour < 12) {
    return {
      timeGreeting: 'Buenos días',
      welcomePhrase: 'Bienvenido, buenos días',
    };
  }
  if (hour >= 12 && hour < 20) {
    return {
      timeGreeting: 'Buenas tardes',
      welcomePhrase: 'Bienvenido, buenas tardes',
    };
  }
  return {
    timeGreeting: 'Buenas noches',
    welcomePhrase: 'Bienvenido, buenas noches',
  };
}

export function getFirstName(fullName?: string): string {
  if (!fullName || !fullName.trim()) return 'Usuario';
  return fullName.trim().split(/\s+/)[0];
}

export function getShortFullName(fullName?: string): string {
  if (!fullName || !fullName.trim()) return 'Usuario Municipal';
  const parts = fullName.trim().split(/\s+/);
  return parts.slice(0, 2).join(' ');
}

export function getInitials(fullName?: string): string {
  if (!fullName || !fullName.trim()) return 'LS';
  const parts = fullName.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

const SPANISH_MONTHS = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

export function getCurrentPeriodInfo(date = new Date()): {
  monthYear: string;
  quarterLabel: string;
  periodTag: string;
} {
  const month = SPANISH_MONTHS[date.getMonth()];
  const year = date.getFullYear();
  const quarter = Math.floor(date.getMonth() / 3) + 1;
  return {
    monthYear: `${month} ${year}`,
    quarterLabel: `${quarter}° Trimestre ${year}`,
    periodTag: `Periodo ${month} ${year}`,
  };
}

export type DueUrgencyLevel = 'overdue' | 'urgent' | 'soon' | 'normal';

export function getDueDateUrgency(dueDate?: string): {
  daysRemaining: number | null;
  label: string;
  level: DueUrgencyLevel;
} {
  if (!dueDate) {
    return { daysRemaining: null, label: 'Sin fecha límite', level: 'normal' };
  }

  const parsed = new Date(dueDate.length === 10 ? `${dueDate}T23:59:59` : dueDate);
  if (Number.isNaN(parsed.getTime())) {
    return { daysRemaining: null, label: dueDate, level: 'normal' };
  }

  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const dueStart = new Date(
    parsed.getFullYear(),
    parsed.getMonth(),
    parsed.getDate(),
  ).getTime();
  const diffDays = Math.round((dueStart - todayStart) / (1000 * 60 * 60 * 24));

  if (diffDays < 0) {
    const overdueDays = Math.abs(diffDays);
    return {
      daysRemaining: diffDays,
      label: overdueDays === 1 ? 'Atrasado 1 día' : `Atrasado ${overdueDays} días`,
      level: 'overdue',
    };
  }
  if (diffDays === 0) {
    return { daysRemaining: 0, label: 'Vence hoy', level: 'urgent' };
  }
  if (diffDays === 1) {
    return { daysRemaining: 1, label: 'Vence mañana', level: 'urgent' };
  }
  if (diffDays <= 7) {
    return { daysRemaining: diffDays, label: `Vence en ${diffDays} días`, level: 'soon' };
  }
  return { daysRemaining: diffDays, label: `En ${diffDays} días`, level: 'normal' };
}
