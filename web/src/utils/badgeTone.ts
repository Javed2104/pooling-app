export type BadgeTone = 'teal' | 'emerald' | 'amber' | 'red' | 'slate' | 'sky';

export function statusTone(status: string): BadgeTone {
  switch (status) {
    case 'CONFIRMED':
    case 'SCHEDULED':
    case 'VERIFIED':
      return 'emerald';
    case 'REQUESTED':
    case 'FULL':
    case 'PENDING':
      return 'amber';
    case 'DECLINED':
    case 'CANCELLED':
    case 'REJECTED':
      return 'red';
    case 'COMPLETED':
    default:
      return 'slate';
  }
}
