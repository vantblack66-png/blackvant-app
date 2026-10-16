import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { NewsItem, AssetSymbol } from '../types/news';
import { fetchAllNews, filterNewsBySymbol, calculateAverageSentiment } from '../services/newsService';

/** Interface untuk store berita */
interface NewsState {
  // State
  newsItems: NewsItem[];
  isLoading: boolean;
  lastUpdated: number | null;
  error: string | null;
  
  // Actions
  fetchNews: () => Promise<void>;
  refreshNews: () => Promise<void>;
  clearError: () => void;
  getNewsForSymbol: (symbol: AssetSymbol) => NewsItem[];
  getAverageSentimentForSymbol: (symbol: AssetSymbol) => number | null;
}

/** Store untuk manajemen berita market */
export const useNewsStore = create<NewsState>()(
  persist(
    (set, get) => ({
      // Initial state
      newsItems: [],
      isLoading: false,
      lastUpdated: null,
      error: null,
      
      // Fetch berita dari semua sumber
      fetchNews: async () => {
        set({ isLoading: true, error: null });
        
        try {
          const response = await fetchAllNews();
          
          set({
            newsItems: response.items,
            lastUpdated: response.lastUpdated,
            isLoading: false
          });
        } catch (error) {
          console.error('Error in fetchNews:', error);
          set({ 
            error: error instanceof Error ? error.message : 'Failed to fetch news',
            isLoading: false 
          });
        }
      },
      
      // Refresh berita (dipanggil manual)
      refreshNews: async () => {
        await get().fetchNews();
      },
      
      // Clear error state
      clearError: () => set({ error: null }),
      
      // Filter berita berdasarkan simbol aset
      getNewsForSymbol: (symbol: AssetSymbol) => {
        const { newsItems } = get();
        return filterNewsBySymbol(newsItems, symbol);
      },
      
      // Hitung rata-rata sentimen untuk simbol tertentu
      getAverageSentimentForSymbol: (symbol: AssetSymbol) => {
        const { newsItems } = get();
        const filteredNews = filterNewsBySymbol(newsItems, symbol);
        return calculateAverageSentiment(filteredNews);
      }
    }),
    {
      name: 'news-storage',
      partialize: (state) => ({
        newsItems: state.newsItems,
        lastUpdated: state.lastUpdated
      })
    }
  )
);