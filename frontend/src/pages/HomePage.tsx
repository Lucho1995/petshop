import { useEffect, useRef, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { motion } from "motion/react";
import {
  ArrowRight,
  ArrowUpRight,
  BadgePercent,
  CalendarCheck,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  Stethoscope,
  Truck,
} from "lucide-react";
import { productsApi } from "@/api/products";
import { cartApi } from "@/api/cart";
import { useAppSelector, useAppDispatch } from "@/store/hooks";
import { setCart } from "@/store/cartSlice";
import ProductCard from "@/components/ui/ProductCard";
import { PET_CATEGORIES } from "@/utils/pets";
import { STORE_IMAGES, responsiveImage } from "@/utils/image";
import { inViewOnce, riseIn, staggerContainer, useRevealInitial } from "@/utils/motion";
import { cn } from "@/utils/cn";

const BENEFITS = [
  { icon: Truck, title: "Envíos a todo el país", text: "Con OCA, Andreani y Correo Argentino." },
  { icon: ShieldCheck, title: "Compra segura", text: "Pagá con Mercado Pago o tarjeta." },
  { icon: CalendarCheck, title: "Turnos online", text: "Reservá con veterinarios matriculados." },
  { icon: BadgePercent, title: "Promociones", text: "Cupones y descuentos de las tiendas." },
];

function Pill({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex rounded-full bg-surface-800 px-3 py-1 text-xs font-semibold text-gray-200 shadow-sm", className)}>
      {children}
    </span>
  );
}

/** Pastel bento card: text block + photo, the whole card is one link. */
function TintCard({
  to,
  tint,
  pill,
  title,
  text,
  cta,
  image,
  imageAlt,
  className,
}: {
  to: string;
  tint: string;
  pill: string;
  title: string;
  text: string;
  cta: string;
  image: string;
  imageAlt: string;
  className?: string;
}) {
  const img = responsiveImage(image, [240, 360, 480, 720]);
  return (
    <motion.div variants={riseIn} className={className}>
      <Link
        to={to}
        className={cn(
          "group relative flex h-full items-center gap-4 overflow-hidden rounded-3xl p-5 sm:gap-6 sm:p-8",
          tint
        )}
      >
        <div className="min-w-0 flex-1">
          <Pill>{pill}</Pill>
          <h2 className="mt-3 text-xl font-semibold leading-tight text-white sm:mt-4 sm:text-[1.7rem]">{title}</h2>
          <p className="mt-2 max-w-sm text-sm leading-relaxed text-gray-300 sm:text-[15px]">{text}</p>
          <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-primary-600">
            {cta}
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden="true" />
          </span>
        </div>
        <div className="relative aspect-square w-24 shrink-0 self-center overflow-hidden rounded-2xl shadow-lg shadow-black/10 sm:w-40 lg:w-48">
          <img
            {...img}
            sizes="(min-width: 640px) 200px, 100px"
            alt={imageAlt}
            width={480}
            height={480}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        </div>
      </Link>
    </motion.div>
  );
}

function SectionHeading({ id, title, subtitle, action }: { id?: string; title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h2 id={id} className="text-2xl font-semibold text-white sm:text-3xl">{title}</h2>
        {subtitle && <p className="mt-1 text-gray-400">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export default function HomePage() {
  const { isAuthenticated } = useAppSelector((s) => s.auth);
  const dispatch = useAppDispatch();
  const queryClient = useQueryClient();
  const rowRef = useRef<HTMLDivElement>(null);
  const revealInitial = useRevealInitial();

  const { data: featured, isLoading } = useQuery({
    queryKey: ["products", "featured"],
    queryFn: () => productsApi.listFeatured().then((r) => r.data),
  });

  const { data: cartData } = useQuery({
    queryKey: ["cart"],
    queryFn: () => cartApi.get().then((r) => r.data),
    enabled: isAuthenticated,
  });

  useEffect(() => {
    if (isAuthenticated) queryClient.refetchQueries({ queryKey: ["cart"] });
  }, [isAuthenticated, queryClient]);

  useEffect(() => {
    if (cartData) dispatch(setCart(cartData));
  }, [cartData, dispatch]);

  // Manual scrolling only: auto-advancing rows need pause controls and
  // distract more than they help.
  const scrollRow = (direction: 1 | -1) => {
    const row = rowRef.current;
    if (row) row.scrollBy({ left: direction * row.clientWidth * 0.8, behavior: "smooth" });
  };

  const hero = responsiveImage(STORE_IMAGES.heroDog, [480, 768, 1080, 1440]);
  const vetImg = responsiveImage(STORE_IMAGES.vetDog, [480, 720, 960]);

  return (
    <div className="pb-8">
      {/* Bento hero */}
      <motion.section
        aria-label="Destacados de la tienda"
        initial={revealInitial}
        animate="show"
        variants={staggerContainer(0.08, "center")}
        className="mx-auto grid max-w-7xl gap-4 px-4 pt-6 sm:px-6 lg:grid-cols-2 lg:px-8"
      >
        {/* Main image card */}
        <motion.div variants={riseIn} className="lg:row-span-2">
          <div className="relative flex h-full min-h-[440px] flex-col justify-end overflow-hidden rounded-3xl bg-surface-700 sm:min-h-[520px]">
            <img
              {...hero}
              sizes="(min-width: 1024px) 50vw, 100vw"
              alt="Perro feliz al aire libre"
              width={1080}
              height={1080}
              fetchPriority="high"
              className="absolute inset-0 h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" aria-hidden="true" />
            <div className="relative p-6 sm:p-10">
              <Pill className="bg-on-image text-black">Todo para tu mascota</Pill>
              <h1 className="mt-4 max-w-md text-4xl font-bold leading-[1.1] text-on-image sm:text-5xl">
                Lo mejor para los que más querés
              </h1>
              <p className="mt-3 max-w-md text-base leading-relaxed text-on-image/90 sm:text-lg">
                Alimento, accesorios y salud de tiendas de todo el país, en un solo lugar.
              </p>
              <Link
                to="/products"
                className="mt-6 inline-flex items-center gap-2 rounded-xl bg-primary-600 px-6 py-3 font-semibold text-on-primary transition hover:bg-primary-700 active:scale-[0.98]"
              >
                Ver productos <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </motion.div>

        <TintCard
          to="/turnos"
          tint="bg-tint-mint"
          pill="Veterinaria"
          title="Turnos con profesionales"
          text="Elegí el veterinario, mirá los horarios libres y reservá en minutos."
          cta="Reservar turno"
          image={STORE_IMAGES.cat}
          imageAlt="Gato atento mirando hacia arriba"
        />
        <TintCard
          to="/products?search=alimento"
          tint="bg-tint-peach"
          pill="Alimentos"
          title="Nutrición para cada etapa"
          text="Balanceados para cachorros, adultos y senior de las mejores marcas."
          cta="Ver alimentos"
          image={STORE_IMAGES.bowl}
          imageAlt="Comedero con alimento balanceado"
        />
        <TintCard
          to="/products"
          tint="bg-tint-sky"
          pill="Accesorios"
          title="Estilo y comodidad para tu compañero"
          text="Camas, correas, ropa y juguetes para que disfrute cada día."
          cta="Explorar accesorios"
          image={STORE_IMAGES.frenchie}
          imageAlt="Bulldog francés con remera amarilla"
          className="lg:col-span-2"
        />
      </motion.section>

      {/* Shop by pet */}
      <section className="mx-auto mt-16 max-w-7xl px-4 sm:px-6 lg:px-8" aria-labelledby="pets-title">
        <SectionHeading id="pets-title" title="Comprá por mascota" subtitle="Encontrá lo que necesita cada una." />
        <motion.ul
          initial={revealInitial}
          whileInView="show"
          viewport={inViewOnce}
          variants={staggerContainer(0.05)}
          className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-7"
        >
          {PET_CATEGORIES.map(({ value, label, icon: Icon }, i) => (
            <motion.li key={value} variants={riseIn}>
              <Link
                to={`/products?pet_type=${value}`}
                className="group flex flex-col items-center gap-3 rounded-2xl border border-surface-600 bg-surface-800 px-2 py-5 transition hover:-translate-y-1 hover:border-primary-600/50 hover:shadow-lg hover:shadow-black/5"
              >
                <span
                  className={cn(
                    "inline-flex h-14 w-14 items-center justify-center rounded-full text-primary-600 transition group-hover:scale-110",
                    ["bg-tint-mint", "bg-tint-peach", "bg-tint-sky", "bg-tint-lilac"][i % 4]
                  )}
                >
                  <Icon className="h-7 w-7" aria-hidden="true" />
                </span>
                <span className="text-sm font-semibold text-gray-200">{label}</span>
              </Link>
            </motion.li>
          ))}
        </motion.ul>
      </section>

      {/* Featured products */}
      <section className="mx-auto mt-16 max-w-7xl px-4 sm:px-6 lg:px-8" aria-labelledby="featured-title">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 id="featured-title" className="text-2xl font-semibold text-white sm:text-3xl">Destacados</h2>
            <p className="mt-1 text-gray-400">Los favoritos de nuestros clientes.</p>
          </div>
          <div className="flex items-center gap-2">
            <Link to="/products" className="mr-2 inline-flex items-center gap-1 text-sm font-semibold text-primary-600 hover:underline">
              Ver todo <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <button
              onClick={() => scrollRow(-1)}
              aria-label="Ver productos anteriores"
              className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-surface-600 text-gray-300 transition hover:border-primary-600 hover:text-primary-600"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              onClick={() => scrollRow(1)}
              aria-label="Ver más productos"
              className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-surface-600 text-gray-300 transition hover:border-primary-600 hover:text-primary-600"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>
        </div>

        {isLoading ? (
          <div className="flex gap-4 overflow-hidden">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-80 w-56 shrink-0 animate-pulse rounded-2xl bg-surface-700" />
            ))}
          </div>
        ) : featured && featured.length > 0 ? (
          <motion.div
            ref={rowRef}
            initial={revealInitial}
            whileInView="show"
            viewport={inViewOnce}
            variants={staggerContainer(0.05)}
            className="-mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {featured.map((product) => (
              <motion.div key={product.id} variants={riseIn} className="w-[220px] shrink-0 snap-start sm:w-[240px]">
                <ProductCard product={product} />
              </motion.div>
            ))}
          </motion.div>
        ) : (
          <p className="rounded-2xl border border-dashed border-surface-600 p-8 text-center text-gray-400">
            Pronto vas a encontrar productos destacados acá.{" "}
            <Link to="/products" className="font-semibold text-primary-600 hover:underline">Ver la tienda</Link>
          </p>
        )}
      </section>

      {/* Vet appointments promo */}
      <motion.section
        initial={revealInitial}
        whileInView="show"
        viewport={inViewOnce}
        variants={riseIn}
        className="mx-auto mt-16 max-w-7xl px-4 sm:px-6 lg:px-8"
        aria-labelledby="vet-title"
      >
        <div className="grid overflow-hidden rounded-3xl bg-tint-lilac lg:grid-cols-2">
          <div className="p-8 sm:p-12">
            <Pill>
              <Stethoscope className="mr-1.5 h-4 w-4 text-primary-600" aria-hidden="true" /> Veterinaria PetShop
            </Pill>
            <h2 id="vet-title" className="mt-5 text-3xl font-bold leading-tight text-white sm:text-4xl">
              Su salud, en buenas manos
            </h2>
            <p className="mt-3 max-w-md text-[15px] leading-relaxed text-gray-300 sm:text-base">
              Reservá turnos de una hora con nuestros profesionales y recibí la confirmación y un recordatorio por email.
            </p>
            <ul className="mt-6 space-y-3 text-[15px] text-gray-200">
              {[
                "Clínica general, dermatología y animales exóticos",
                "Elegí día y horario según la disponibilidad real",
                "Cancelá o reprogramá online sin llamar",
              ].map((item) => (
                <li key={item} className="flex items-start gap-3">
                  <CalendarCheck className="mt-0.5 h-5 w-5 shrink-0 text-primary-600" aria-hidden="true" />
                  {item}
                </li>
              ))}
            </ul>
            <Link
              to="/turnos"
              className="mt-8 inline-flex items-center gap-2 rounded-xl bg-primary-600 px-6 py-3 font-semibold text-on-primary transition hover:bg-primary-700 active:scale-[0.98]"
            >
              Reservar turno <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
          <div className="relative min-h-[280px]">
            <img
              {...vetImg}
              sizes="(min-width: 1024px) 50vw, 100vw"
              alt="Perro con anteojos leyendo una revista"
              width={960}
              height={720}
              loading="lazy"
              decoding="async"
              className="absolute inset-0 h-full w-full object-cover"
            />
          </div>
        </div>
      </motion.section>

      {/* Benefits */}
      <section className="mx-auto mt-16 max-w-7xl px-4 sm:px-6 lg:px-8" aria-label="Beneficios">
        <motion.ul
          initial={revealInitial}
          whileInView="show"
          viewport={inViewOnce}
          variants={staggerContainer(0.06)}
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          {BENEFITS.map(({ icon: Icon, title, text }, i) => (
            <motion.li
              key={title}
              variants={riseIn}
              className="flex items-start gap-4 rounded-2xl border border-surface-600 bg-surface-800 p-5"
            >
              <span
                className={cn(
                  "inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-primary-600",
                  ["bg-tint-mint", "bg-tint-sky", "bg-tint-lilac", "bg-tint-peach"][i]
                )}
              >
                <Icon className="h-6 w-6" aria-hidden="true" />
              </span>
              <div>
                <h3 className="font-sans font-semibold text-white">{title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-gray-400">{text}</p>
              </div>
            </motion.li>
          ))}
        </motion.ul>
      </section>

      {/* Help */}
      <section className="mx-auto mt-16 max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col items-start justify-between gap-4 rounded-3xl border border-surface-600 bg-surface-900 p-8 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-xl font-semibold text-white">¿Primera vez en PetShop?</h2>
            <p className="mt-1 text-gray-400">Creá tu cuenta para comprar, seguir tus pedidos y reservar turnos.</p>
          </div>
          {isAuthenticated ? (
            <Link to="/mis-turnos" className="inline-flex items-center gap-2 font-semibold text-primary-600 hover:underline">
              <CalendarCheck className="h-4 w-4" aria-hidden="true" /> Ver mis turnos
            </Link>
          ) : (
            <Link
              to="/register"
              className="inline-flex items-center gap-2 rounded-xl border border-surface-500 px-5 py-2.5 font-semibold text-gray-200 transition hover:border-primary-600 hover:text-primary-600"
            >
              Crear cuenta gratis
            </Link>
          )}
        </div>
      </section>
    </div>
  );
}
