package main

import (
	"encoding/json"
	"errors"
	"fmt"
	"io/fs"
	"maps"
	"os"
	"path/filepath"
	"sync"
)

// Quote is one asset's latest price, in the currency it trades in.
type Quote struct {
	Price  float64 `json:"price"`
	Change float64 `json:"change"` // vs previous close (crypto: 24h ago)
	Pct    float64 `json:"pct"`
	// nil when the source doesn't provide it
	Volume *float64 `json:"volume,omitempty"` // lots of 1,000 shares
	Amount *float64 `json:"amount,omitempty"` // hundred millions (億)
	AsOf   int64    `json:"asOf"`             // epoch ms of the price itself, not of the fetch
	Day    string   `json:"day"`              // trading day in the market's own timezone
}

// Snapshot is the /v1/quotes response body.
type Snapshot struct {
	USDTWD float64          `json:"usdTwd"` // 0 until first fetched
	FXAsOf int64            `json:"fxAsOf"`
	FXDay  string           `json:"fxDay"`
	Quotes map[string]Quote `json:"quotes"`
}

const fxSymbol = "USDTWD"

type state struct {
	Snapshot
	// day -> symbol -> last price seen that day. Kept so that drawdown, Sharpe
	// and real candles can be computed later; it can't be recovered afterwards.
	History map[string]map[string]float64 `json:"history"`
}

// Store holds the last good prices in memory and mirrors them to disk, so a
// restart or a failing source never loses them.
type Store struct {
	path string
	mu   sync.RWMutex
	st   state
}

func OpenStore(path string) (*Store, error) {
	s := &Store{path: path}
	b, err := os.ReadFile(path)
	switch {
	case errors.Is(err, fs.ErrNotExist):
	case err != nil:
		return nil, err
	default:
		// Refuse to start rather than overwrite history we can't parse.
		if err := json.Unmarshal(b, &s.st); err != nil {
			return nil, fmt.Errorf("%s: %w", path, err)
		}
	}
	if s.st.Quotes == nil {
		s.st.Quotes = map[string]Quote{}
	}
	if s.st.History == nil {
		s.st.History = map[string]map[string]float64{}
	}
	return s, nil
}

func (s *Store) Snapshot() Snapshot {
	s.mu.RLock()
	defer s.mu.RUnlock()
	out := s.st.Snapshot
	out.Quotes = maps.Clone(out.Quotes)
	return out
}

// Apply merges u. Symbols missing from u keep their last price, and an update
// older than what we already have is ignored.
func (s *Store) Apply(u Snapshot) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	for sym, q := range u.Quotes {
		if q.Price <= 0 || q.AsOf < s.st.Quotes[sym].AsOf {
			continue
		}
		s.st.Quotes[sym] = q
		s.record(q.Day, sym, q.Price)
	}
	if u.USDTWD > 0 && u.FXAsOf >= s.st.FXAsOf {
		s.st.USDTWD, s.st.FXAsOf, s.st.FXDay = u.USDTWD, u.FXAsOf, u.FXDay
		s.record(u.FXDay, fxSymbol, u.USDTWD)
	}
	return s.save()
}

func (s *Store) record(day, sym string, price float64) {
	if s.st.History[day] == nil {
		s.st.History[day] = map[string]float64{}
	}
	s.st.History[day][sym] = price
}

// save writes a temp file and renames it, so a crash can't truncate history.
func (s *Store) save() error {
	b, err := json.Marshal(s.st)
	if err != nil {
		return err
	}
	if err := os.MkdirAll(filepath.Dir(s.path), 0o700); err != nil {
		return err
	}
	tmp := s.path + ".tmp"
	if err := os.WriteFile(tmp, b, 0o600); err != nil {
		return err
	}
	return os.Rename(tmp, s.path)
}
