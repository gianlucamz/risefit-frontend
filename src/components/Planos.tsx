"use client";

import { useEffect, useMemo, useState } from "react";
import PlanoCard from "./PlanoCard";
import { obterPlanosAPI, type PlanoDetalhes } from "@/services/api";

function ehPlanoDestaque(
  plano: PlanoDetalhes,
  indice: number,
  total: number,
): boolean {
  const texto = `${plano.nome} ${plano.descricao || ""}`.toLowerCase();
  if (
    texto.includes("personalizado") ||
    texto.includes("popular") ||
    texto.includes("mais escolhido")
  ) {
    return true;
  }

  return total === 3 && indice === 1;
}

export default function Planos() {
  const [planos, setPlanos] = useState<PlanoDetalhes[]>([]);
  const [carregando, setCarregando] = useState(true);

  useEffect(() => {
    let ativo = true;

    obterPlanosAPI()
      .then((dados) => {
        if (!ativo) return;
        const ativos = Array.isArray(dados)
          ? dados.filter((p) => p.ativo !== false)
          : [];
        setPlanos(ativos);
      })
      .catch(() => {
        if (!ativo) return;
        setPlanos([]);
      })
      .finally(() => {
        if (ativo) setCarregando(false);
      });

    return () => {
      ativo = false;
    };
  }, []);

  const linhas = useMemo(() => {
    const grupos: PlanoDetalhes[][] = [];
    for (let i = 0; i < planos.length; i += 3) {
      grupos.push(planos.slice(i, i + 3));
    }
    return grupos;
  }, [planos]);

  const existeDestaqueExplicito = useMemo(
    () =>
      planos.some((p) => {
        const texto = `${p.nome} ${p.descricao || ""}`.toLowerCase();
        return (
          texto.includes("personalizado") ||
          texto.includes("popular") ||
          texto.includes("mais escolhido")
        );
      }),
    [planos],
  );

  return (
    <section id="planos" className="scroll-mt-24 pt-14 lg:pt-16.75">
      <div className="mx-auto max-w-360 px-4 sm:px-8 lg:px-12 xl:px-21">
        <p className="text-center text-sm uppercase leading-none text-black lg:text-base">
          Nossos planos
        </p>
        <h2 className="mt-3 text-center text-[32px] font-bold leading-[1.15] tracking-[0.01em] text-black lg:mt-3 lg:text-[50px] lg:leading-none">
          Escolha o plano ideal para você
        </h2>

        {carregando ? (
          <div className="mt-12 grid justify-items-center gap-8 lg:mt-14.25 lg:grid-cols-3">
            {[0, 1, 2].map((skeleton) => (
              <div
                key={skeleton}
                className="h-116.25 w-full max-w-94.25 animate-pulse rounded-[26px] border border-gray-200 bg-white p-8"
              />
            ))}
          </div>
        ) : planos.length === 0 ? (
          <div className="mt-12 rounded-[26px] border border-gray-200 bg-white p-10 text-center lg:mt-14.25">
            <p className="text-base font-semibold text-dark">
              Nenhum plano disponível no momento
            </p>
            <p className="mt-1 text-sm text-gray-500">
              Os planos cadastrados no painel administrativo aparecerão aqui
              automaticamente.
            </p>
          </div>
        ) : (
          <div className="mt-12 flex flex-col gap-12 lg:mt-14.25">
            {linhas.map((grupo, indiceLinha) => {
              const linhaCompleta = grupo.length === 3;

              return (
                <div
                  key={indiceLinha}
                  className={
                    linhaCompleta
                      ? "grid justify-items-center gap-8 lg:grid-cols-3 lg:gap-8 xl:gap-12"
                      : "flex flex-col items-center justify-center gap-8 lg:flex-row lg:items-stretch lg:gap-8 xl:gap-12"
                  }
                >
                  {grupo.map((plano, indiceNoGrupo) => {
                    const indiceGlobal = indiceLinha * 3 + indiceNoGrupo;
                    const texto =
                      `${plano.nome} ${plano.descricao || ""}`.toLowerCase();
                    const destaque = existeDestaqueExplicito
                      ? texto.includes("personalizado") ||
                        texto.includes("popular") ||
                        texto.includes("mais escolhido")
                      : ehPlanoDestaque(plano, indiceGlobal, planos.length);

                    return (
                      <PlanoCard
                        key={plano.id}
                        plano={plano}
                        destaque={destaque}
                      />
                    );
                  })}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
