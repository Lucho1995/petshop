import { useEffect, useState } from "react";
import { preloadRecaptcha } from "@/utils/recaptcha";
import { isAxiosError } from "axios";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { safeRedirect } from "@/utils/redirect";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import { authApi } from "@/api/auth";
import { useAppDispatch } from "@/store/hooks";
import { setCredentials } from "@/store/authSlice";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";
import type { LoginPayload } from "@/types";

export default function LoginPage() {
  const { register, handleSubmit, formState: { errors } } = useForm<LoginPayload>();
  const [loading, setLoading] = useState(false);
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const requested = searchParams.get("redirect");
  const redirectTo = safeRedirect(requested);

  useEffect(preloadRecaptcha, []);

  const onSubmit = async (data: LoginPayload) => {
    setLoading(true);
    try {
      const res = await authApi.login(data);
      dispatch(setCredentials(res.data));
      const isAdmin = res.data.user.role === "admin";
      const home = isAdmin ? "/admin" : res.data.user.role === "vet" ? "/veterinario" : "/";
      toast.success("Bienvenido!");
      // Explicit destination wins (admin pages only for admins); otherwise
      // admins land on the dashboard, vets on their panel, everyone else on the storefront.
      const wantsAdmin = redirectTo.startsWith("/admin");
      navigate(requested && (!wantsAdmin || isAdmin) ? redirectTo : home, { replace: true });
    } catch (err) {
      const status = isAxiosError(err) ? err.response?.status : undefined;
      toast.error(
        status === 429
          ? "Demasiados intentos. Esperá unos minutos y volvé a probar."
          : status === 401
            ? "Email o contraseña incorrectos"
            : status === 400
              ? "No pudimos verificar que no seas un robot. Intentá de nuevo."
              : "No se pudo iniciar sesión. Intentá de nuevo."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4">
      <div className="w-full max-w-md bg-surface-800 rounded-xl shadow-lg border border-surface-600 p-8">
        <h1 className="text-2xl font-bold text-white text-center mb-6">Ingresar</h1>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <Input
            id="email"
            label="Email"
            type="email"
            {...register("email", { required: "Email es requerido" })}
            error={errors.email?.message}
          />
          <Input
            id="password"
            label="Contraseña"
            type="password"
            {...register("password", { required: "Contraseña es requerida" })}
            error={errors.password?.message}
          />
          <Button type="submit" className="w-full" isLoading={loading}>
            Ingresar
          </Button>
        </form>

        <p className="mt-4 text-center text-sm text-gray-400">
          ¿No tenés cuenta?{" "}
          <Link
            to={redirectTo === "/" ? "/register" : `/register?redirect=${encodeURIComponent(redirectTo)}`}
            className="text-primary-600 hover:underline font-medium">
            Registrate
          </Link>
        </p>
      </div>
    </div>
  );
}
