"use client"

import { useState, useCallback, useMemo } from "react"
import { parseEther, formatEther } from "viem"

const GRID_SIZE = 16
const PALETTE = [
    "#000000", // black
    "#FFFFFF", // white
    "#FF0000", // red
    "#00FF00", // green
    "#0000FF", // blue
    "#FFFF00", // yellow
    "#FF00FF", // magenta
    "#00FFFF", // cyan
    "#808080", // gray
    "#C0C0C0", // silver
    "#800000", // maroon
    "#808000", // olive
    "#008000", // dark green
    "#800080", // purple
    "#008080", // teal
    "#000080", // navy
]

interface PixelArtEditorProps {
    onPixelDataReady: (pixelData: string, editionPrice: string, maxSupply: string) => void
    platformFee: bigint
}

export default function PixelArtEditor({ onPixelDataReady, platformFee }: PixelArtEditorProps) {
    const [selectedColor, setSelectedColor] = useState(0)
    const [pixels, setPixels] = useState<number[]>(Array(GRID_SIZE * GRID_SIZE).fill(0))
    const [editionPrice, setEditionPrice] = useState("0")
    const [maxSupply, setMaxSupply] = useState("0")

    const handlePixelClick = useCallback((index: number) => {
        setPixels(prev => {
            const newPixels = [...prev]
            newPixels[index] = selectedColor
            return newPixels
        })
    }, [selectedColor])

    const handleCreate = () => {
        // Convert pixel array to bytes (128 bytes = 256 nibbles for 16x16 grid)
        // Each pixel is 4 bits (nibble), so 2 pixels per byte
        const bytes: number[] = []
        for (let i = 0; i < 128; i++) {
            const pixelIdx1 = i * 2
            const pixelIdx2 = i * 2 + 1
            const color1 = pixels[pixelIdx1] || 0
            const color2 = pixels[pixelIdx2] || 0
            bytes[i] = (color1 << 4) | color2
        }
        
        // Convert to hex string (without 0x prefix, each byte as 2 hex chars)
        // Total should be 256 hex characters (128 bytes * 2)
        const hexString = bytes.map(b => b.toString(16).padStart(2, '0')).join('')
        
        // Validate length
        if (hexString.length !== 256) {
            alert(`Error: Expected 256 hex characters, got ${hexString.length}. Please fill all pixels.`)
            return
        }
        
        onPixelDataReady(hexString, editionPrice, maxSupply)
    }

    const totalCost = useMemo(() => {
        try {
            const fee = platformFee || 0n
            return formatEther(fee)
        } catch {
            return "0"
        }
    }, [platformFee])

    return (
        <div className="bg-white border border-zinc-300 rounded-lg p-6 space-y-6">
            <h3 className="text-lg font-semibold text-zinc-900">Create Pixel Art</h3>
            
            {/* Color Palette */}
            <div>
                <label className="block text-sm font-medium text-zinc-700 mb-2">
                    Select Color
                </label>
                <div className="grid grid-cols-8 gap-2">
                    {PALETTE.map((color, index) => (
                        <button
                            key={index}
                            type="button"
                            onClick={() => setSelectedColor(index)}
                            className={`w-10 h-10 rounded border-2 transition-all ${
                                selectedColor === index
                                    ? "border-blue-500 ring-2 ring-blue-300"
                                    : "border-zinc-300 hover:border-zinc-400"
                            }`}
                            style={{ backgroundColor: color }}
                            title={`Color ${index}`}
                        />
                    ))}
                </div>
            </div>

            {/* Pixel Grid */}
            <div>
                <label className="block text-sm font-medium text-zinc-700 mb-2">
                    Pixel Grid (16x16) - Click to paint
                </label>
                <div className="border-2 border-zinc-300 rounded-lg p-2 inline-block">
                    <div
                        className="grid grid-cols-16 gap-0 bg-zinc-100"
                        style={{
                            width: `${GRID_SIZE * 20}px`,
                            height: `${GRID_SIZE * 20}px`,
                        }}
                    >
                        {pixels.map((colorIndex, index) => (
                            <button
                                key={index}
                                type="button"
                                onClick={() => handlePixelClick(index)}
                                className="border border-zinc-300 hover:border-zinc-500 transition-colors"
                                style={{
                                    backgroundColor: PALETTE[colorIndex] || PALETTE[0],
                                    width: "20px",
                                    height: "20px",
                                    padding: 0,
                                }}
                                title={`Pixel ${index}`}
                            />
                        ))}
                    </div>
                </div>
                <button
                    type="button"
                    onClick={() => setPixels(Array(GRID_SIZE * GRID_SIZE).fill(0))}
                    className="mt-2 px-4 py-2 bg-zinc-200 hover:bg-zinc-300 text-zinc-800 rounded-md text-sm"
                >
                    Clear Canvas
                </button>
            </div>

            {/* Edition Price and Max Supply */}
            <div className="grid grid-cols-2 gap-4">
                <div>
                    <label className="block text-sm font-medium text-zinc-700 mb-2">
                        Edition Price (ETH)
                    </label>
                    <input
                        type="text"
                        value={editionPrice}
                        onChange={(e) => setEditionPrice(e.target.value)}
                        placeholder="0.01"
                        className="w-full px-3 py-2 border border-zinc-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    <p className="text-xs text-zinc-500 mt-1">
                        Price others pay to mint copies (0 = not for sale)
                    </p>
                </div>
                <div>
                    <label className="block text-sm font-medium text-zinc-700 mb-2">
                        Max Supply
                    </label>
                    <input
                        type="text"
                        value={maxSupply}
                        onChange={(e) => setMaxSupply(e.target.value)}
                        placeholder="100"
                        className="w-full px-3 py-2 border border-zinc-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    <p className="text-xs text-zinc-500 mt-1">
                        Maximum editions (0 = unlimited)
                    </p>
                </div>
            </div>

            {/* Cost Summary */}
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <p className="text-sm text-blue-800">
                    <span className="font-medium">Platform Fee:</span> {totalCost} ETH
                </p>
                <p className="text-xs text-blue-600 mt-1">
                    This fee is paid when creating a new pixel art NFT
                </p>
            </div>

            {/* Create Button */}
            <button
                onClick={handleCreate}
                className="w-full py-3 bg-blue-500 hover:bg-blue-600 text-white rounded-md font-semibold transition-colors"
            >
                Create Pixel Art NFT
            </button>
        </div>
    )
}

