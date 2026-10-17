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
import type { RegisterPayload } from "@/types";

export default function RegisterPage() {
  const { register, handleSubmit, formState: { errors } } = useForm<RegisterPayload>();
  const [loading, setLoading] = useState(false);
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirectTo = safeRedirect(searchParams.get("redirect"));

  useEffect(preloadRecaptcha, []);

  const onSubmit = async (data: RegisterPayload) => {
    setLoading(true);
    try {
      const res = await authApi.register(data);
      dispatch(setCredentials(res.data));
      toast.success("Cuenta creada exitosamente!");
      navigate(redirectTo);
    } catch (err) {
      const status = isAxiosError(err) ? err.response?.status : undefined;
      toast.error(
        status === 409
          ? "Ya existe una cuenta con ese email"
          : status === 429
            ? "Demasiados intentos. Esperá unos minutos y volvé a probar."
            : status === 400
              ? "No pudimos verificar que no seas un robot. Intentá de nuevo."
              : "Error al crear la cuenta"
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4">
      <div className="w-full max-w-md bg-surface-800 rounded-xl shadow-lg border border-surface-600 p-8">
        <h1 className="text-2xl font-bold text-white text-center mb-6">Crear cuenta</h1>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <Input
              id="first_name"
              label="Nombre"
              {...register("first_name", { required: "Nombre es requerido" })}
              error={errors.first_name?.message}
            />
            <Input
              id="last_name"
              label="Apellido"
              {...register("last_name", { required: "Apellido es requerido" })}
              error={errors.last_name?.message}
            />
          </div>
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
            {...register("password", {
              required: "Contraseña es requerida",
              minLength: { value: 8, message: "Mínimo 8 caracteres" },
            })}
            error={errors.password?.message}
          />
          <Input
            id="phone"
            label="Teléfono (opcional)"
            {...register("phone")}
          />
          {/* Honeypot: hidden from people, bots that fill every field get rejected by the API */}
          <div aria-hidden="true" className="absolute -left-[9999px] w-px h-px overflow-hidden">
            <label htmlFor="website">No completar este campo</label>
            <input id="website" type="text" tabIndex={-1} autoComplete="off" {...register("website")} />
          </div>
          <Button type="submit" className="w-full" isLoading={loading}>
            Crear cuenta
          </Button>
        </form>

        <p className="mt-4 text-center text-sm text-gray-400">
          ¿Ya tenés cuenta?{" "}
          <Link
            to={redirectTo === "/" ? "/login" : `/login?redirect=${encodeURIComponent(redirectTo)}`}
            className="text-primary-600 hover:underline font-medium">
            Ingresá
          </Link>
        </p>
      </div>
    </div>
  );
}
