import { createContext, useContext } from 'react';

// Quando a tabela é rolada para baixo, a busca e o resumo acima dela se recolhem
// para a tabela ganhar a tela; voltam ao rolar para cima com a tabela no topo.
export const RecolherContext = createContext(false);
export const useRecolhido = () => useContext(RecolherContext);

// Marca o contêiner com rolagem de cada tabela
export const ATRIBUTO_ROLAGEM = 'data-rolagem-tabela';
export const PROPS_ROLAGEM = { [ATRIBUTO_ROLAGEM]: '' };
