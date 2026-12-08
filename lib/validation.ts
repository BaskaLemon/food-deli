// Same rules the sign-up form already enforces, so the API can't be bypassed with a direct request.
const EMAIL_RE = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
const PASSWORD_RE = /^(?=.*\d)(?=.*[a-z])(?=.*[A-Z])(?=.*[\W_]).{8,20}$/;

export const isValidEmail = (value: string) => EMAIL_RE.test(value);

export const isStrongPassword = (value: string) => PASSWORD_RE.test(value);
