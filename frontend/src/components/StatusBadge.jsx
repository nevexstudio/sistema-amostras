import React from 'react';

const STATUS_LABELS = {
  disponivel: 'Disponível',
  em_uso: 'Em Uso',
  com_cliente: 'Com Cliente',
  perdida: 'Perdida',
  descartada: 'Descartada',
  venda: 'Venda',
  interessado: 'Interessado',
  negociacao: 'Negociação',
  proposta: 'Proposta',
  sem_interesse: 'Sem Interesse',
};

export default function StatusBadge({ status }) {
  if (!status) return null;
  return (
    <span className={`badge badge-${status}`}>
      {STATUS_LABELS[status] || status}
    </span>
  );
}
