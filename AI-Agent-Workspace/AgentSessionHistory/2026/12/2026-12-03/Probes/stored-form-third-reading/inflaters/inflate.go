package main

import (
	"bytes"
	"compress/flate"
	"encoding/hex"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"sort"
	"strings"
)

func main() {
	files, _ := filepath.Glob(filepath.Join(os.Args[1], "*.deflate"))
	sort.Strings(files)
	for _, f := range files {
		data, _ := os.ReadFile(f)
		r := flate.NewReader(bytes.NewReader(data))
		out, err := io.ReadAll(r)
		name := strings.TrimSuffix(filepath.Base(f), ".deflate")
		if err != nil {
			fmt.Printf("%s\tgo-flate\trefused (%v)\n", name, err)
		} else {
			fmt.Printf("%s\tgo-flate\tok %s\n", name, hex.EncodeToString(out))
		}
	}
}
