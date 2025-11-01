"use client"

import PixelArtNFT from "@/components/PixelArtNFT"
import { useAccount, useChainId } from "wagmi"
import { ConnectButton } from "@rainbow-me/rainbowkit"
import { PIXEL_ART_CONTRACT_ADDRESSES } from "@/config/customContract"

export default function PixelArtPage() {
    const account = useAccount()
    const chainId = useChainId()
    const chainSupported = chainId in PIXEL_ART_CONTRACT_ADDRESSES && 
                          PIXEL_ART_CONTRACT_ADDRESSES[chainId] !== "<CONTRACT_ADDR>"

    return (
        <div className="min-h-screen bg-zinc-50 flex flex-col">
            <main className="flex-1 container mx-auto px-4 py-8">
                <div className="max-w-4xl mx-auto">
                    {!account.isConnected ? (
                        <div className="p-8 bg-white rounded-xl shadow-sm border border-zinc-200 text-center">
                            <p className="text-lg text-zinc-600 mb-4">
                                Connect your wallet to create and mint Pixel Art NFTs
                            </p>
                            <div className="flex justify-center">
                                <ConnectButton />
                            </div>
                        </div>
                    ) : !chainSupported ? (
                        <div className="p-8 bg-white rounded-xl shadow-sm border border-zinc-200 text-center">
                            <p className="text-lg text-red-600 mb-4">
                                Contract not configured for chain ID {chainId}. Please update the contract address.
                            </p>
                            <div className="flex justify-center">
                                <ConnectButton />
                            </div>
                        </div>
                    ) : (
                        <PixelArtNFT />
                    )}
                </div>
            </main>

            <footer className="bg-white border-t border-zinc-200 py-4 mt-8">
                <div className="container mx-auto px-4">
                    <p className="text-center text-zinc-500 text-sm">
                        Pixel Art NFT dApp • Create, View, and Mint 16x16 Pixel Art NFTs
                    </p>
                </div>
            </footer>
        </div>
    )
}

