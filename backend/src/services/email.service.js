export async function sendPasswordResetEmail({ email, resetUrl }) {
  console.log(`Password reset link for ${email}: ${resetUrl}`);
}
