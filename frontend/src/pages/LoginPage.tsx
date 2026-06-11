import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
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

  const onSubmit = async (data: LoginPayload) => {
    setLoading(true);
    try {
      const res = await authApi.login(data);
      dispatch(setCredentials(res.data));
      toast.success("Bienvenido!");
      navigate("/");
    } catch {
      toast.error("Email o contraseña incorrectos");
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
          <Link to="/register" className="text-primary-600 hover:underline font-medium">
            Registrate
          </Link>
        </p>
      </div>
    </div>
  );
}
