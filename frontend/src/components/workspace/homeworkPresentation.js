export const statusLabels = { assigned: 'Assigned', submitted: 'Awaiting review', reviewed: 'Reviewed' };
export const workTypeLabels = { homework: 'Homework', classwork: 'Classwork' };
export const gradeLabels = { excellent: 'Excellent', good: 'Good', needs_practice: 'Needs practice' };
export const emailLabels = { queued: 'Email pending', sending: 'Sending email', sent: 'Email sent', failed: 'Email delivery failed' };
export const formatDate = value => value ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)) : 'No due date';
