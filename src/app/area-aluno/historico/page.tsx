"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import {
  obterChaveSemanaDomingo,
  obterRegistrosSemana,
} from "@/app/area-aluno/treinos/dia/[dia]/page";
import { Cartao, LinkSeta, PaginaInterna } from "@/components/PainelUI";
import {
  evolucaoSemanal,
  formatarDuracao,
  resumoSemana,
  treinosAnteriores,
} from "@/data/aluno";
import { useUsuarioLogado } from "@/lib/sessao";

const subscribeVazio = () => () => {};

function formatarDataCurta(data: Date): string {
  const dia = String(data.getDate()).padStart(2, "0");
  const mes = String(data.getMonth() + 1).padStart(2, "0");
  return `${dia}/${mes}`;
}

function formatarChaveIso(data: Date): string {
  const ano = data.getFullYear();
  const mes = String(data.getMonth() + 1).padStart(2, "0");
  const dia = String(data.getDate()).padStart(2, "0");
  return `${ano}-${mes}-${dia}`;
}

function obterPeriodoSemana(dataBase: Date = new Date()): string {
  const hoje = new Date(
    dataBase.getFullYear(),
    dataBase.getMonth(),
    dataBase.getDate(),
  );

  const domingo = new Date(hoje);
  domingo.setDate(hoje.getDate() - hoje.getDay());

  const sabado = new Date(domingo);
  sabado.setDate(domingo.getDate() + 6);

  return `${formatarDataCurta(domingo)} a ${formatarDataCurta(sabado)}`;
}

export default function HistoricoPage() {
  const router = useRouter();
  const usuarioSessao = useUsuarioLogado();

  const montado = useSyncExternalStore(
    subscribeVazio,
    () => true,
    () => false,
  );

  const [dataReferencia, setDataReferencia] = useState<Date>(() => new Date());

  useEffect(() => {
    document.title = "Histórico e progresso | RiseFit";
  }, []);

  useEffect(() => {
    if (!montado) return;

    const intervalo = window.setInterval(() => {
      const agora = new Date();
      setDataReferencia((anterior) =>
        obterChaveSemanaDomingo(anterior) !== obterChaveSemanaDomingo(agora) ||
        formatarChaveIso(anterior) !== formatarChaveIso(agora)
          ? agora
          : anterior,
      );
    }, 60_000);

    return () => window.clearInterval(intervalo);
  }, [montado]);

  let sessaoStorageId: string | number | undefined;
  let temSessaoStorage = false;

  if (montado) {
    const raw =
      localStorage.getItem("usuario") || sessionStorage.getItem("usuario");
    if (raw) {
      temSessaoStorage = true;
      try {
        const parsed: unknown = JSON.parse(raw);
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          const obj = parsed as Record<string, unknown>;
          if (typeof obj.id === "number" || typeof obj.id === "string") {
            sessaoStorageId = obj.id;
          }
        }
      } catch {
        temSessaoStorage = false;
      }
    }
  }

  const usuarioId = montado
    ? (usuarioSessao?.id ?? sessaoStorageId)
    : undefined;

  useEffect(() => {
    if (!montado) return;

    const temSessao = Boolean(usuarioId) || temSessaoStorage;
    if (!temSessao) {
      router.push("/login");
    }
  }, [montado, usuarioId, temSessaoStorage, router]);

  const periodoSemana = obterPeriodoSemana(dataReferencia);
  const metaSemana = resumoSemana.meta > 0 ? resumoSemana.meta : 5;

  const registrosSemana =
    montado && usuarioId !== undefined
      ? obterRegistrosSemana(usuarioId, dataReferencia)
      : [];

  const conclusoesRegistradas = registrosSemana.length;
  const treinosConcluidosSemana = Math.min(conclusoesRegistradas, metaSemana);

  const totalSegundosSemana = registrosSemana.reduce(
    (acc, item) => acc + (item.duracaoSeg || 0),
    0,
  );
  const tempoSemanaMinutos =
    totalSegundosSemana > 0
      ? Math.max(1, Math.round(totalSegundosSemana / 60))
      : 0;

  const totalKcalSemana = registrosSemana.reduce(
    (acc, item) => acc + (item.caloriasKcal || 0),
    0,
  );
  const caloriasSemanaExibidas = `${totalKcalSemana} kcal`;

  const maxSemana = Math.max(...evolucaoSemanal.map((s) => s.treinos), 1);

  const indicadores = [
    {
      titulo: "Tempo de treino",
      valor: formatarDuracao(tempoSemanaMinutos),
      nota: `Semana atual (${periodoSemana})`,
    },
    {
      titulo: "Calorias queimadas",
      valor: caloriasSemanaExibidas,
      nota: "Treinos e cardio na semana",
    },
    {
      titulo: "Peso atual",
      valor: resumoSemana.peso,
      nota: "Sem dados para comparação",
    },
  ];

  return (
    <PaginaInterna
      voltar={{ href: "/area-aluno", rotulo: "Área do Aluno" }}
      titulo="Histórico e progresso"
      subtitulo="Acompanhe sua constância com base nos treinos registrados."
    >
      <p className="-mt-3 mb-6 flex items-center gap-2 text-sm font-medium text-brand">
        <svg
          viewBox="0 0 24 24"
          className="h-4 w-4"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <path d="M5 20v-4M10 20v-8M15 20v-6M20 20V8" />
        </svg>
        Semana atual: {periodoSemana}
      </p>

      <div className="grid gap-6 sm:grid-cols-3">
        {indicadores.map((item) => (
          <Cartao key={item.titulo} titulo={item.titulo}>
            <p className="text-2xl font-semibold text-dark lg:text-3xl">
              {item.valor}
            </p>
            <p className="mt-4 text-sm text-gray-500">{item.nota}</p>
          </Cartao>
        ))}
      </div>

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[1.2fr_1fr]">
        <Cartao titulo="Evolução semanal">
          <p className="text-sm text-gray-500">Treinos concluídos por semana</p>
          <div
            className="mt-6 flex h-48 items-end justify-around gap-6"
            role="img"
            aria-label={evolucaoSemanal
              .map((s) => `${s.rotulo}: ${s.treinos} treinos`)
              .join("; ")}
          >
            {evolucaoSemanal.map((semana) => (
              <div
                key={semana.rotulo}
                className="flex w-24 flex-col items-center"
              >
                <span className="mb-2 font-semibold text-dark">
                  {semana.treinos}
                </span>
                <div
                  className="w-full rounded-sm bg-brand"
                  style={{
                    height: `${Math.max((semana.treinos / maxSemana) * 110, 3)}px`,
                  }}
                />
                <span className="mt-3 text-sm whitespace-nowrap text-gray-500">
                  {semana.rotulo}
                </span>
              </div>
            ))}
          </div>
          <p className="mt-6 text-sm text-gray-500">
            A semana atual ainda está em andamento.
          </p>
        </Cartao>

        <Cartao titulo="Sessões registradas">
          <ul className="divide-y divide-gray-200 border-b border-gray-200">
            {treinosAnteriores.map((treino) => (
              <li
                key={treino.id}
                className="flex justify-between py-3.5 text-sm"
              >
                <span className="text-gray-500">
                  {treino.dataCurta.slice(0, 5)} • {treino.grupo}
                </span>
                <span className="font-semibold text-dark">
                  {treino.duracaoMin} min
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-sm text-gray-500">
            Semana atual: {treinosConcluidosSemana} de {metaSemana} treinos
            concluídos, {formatarDuracao(tempoSemanaMinutos)} e{" "}
            {caloriasSemanaExibidas}.
          </p>
          <div className="mt-4">
            <LinkSeta href="/area-aluno">Voltar aos meus treinos</LinkSeta>
          </div>
        </Cartao>
      </div>
    </PaginaInterna>
  );
}
