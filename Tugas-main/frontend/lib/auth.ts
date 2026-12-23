import Cookies from "js-cookie";

export interface User {
  id: string;
  name: string;
  email: string;
  role: "TEACHER" | "STUDENT";
  nimNip?: string | null;
  department?: string | null;
}

export const setAuthData = (token: string, user: User) => {
  Cookies.set("token", token, { expires: 7, sameSite: "strict" });
  Cookies.set("user", JSON.stringify(user), { expires: 7, sameSite: "strict" });
};

export const updateStoredUser = (user: User) => {
  Cookies.set("user", JSON.stringify(user), { expires: 7, sameSite: "strict" });
};

export const getUser = (): User | null => {
  try {
    const userStr = Cookies.get("user");
    return userStr ? JSON.parse(userStr) : null;
  } catch {
    return null;
  }
};

export const getToken = () => Cookies.get("token");

export const logout = () => {
  Cookies.remove("token");
  Cookies.remove("user");
  if (typeof window !== "undefined") {
    window.location.href = "/login";
  }
};

export const isAuthenticated = () => !!getToken();
