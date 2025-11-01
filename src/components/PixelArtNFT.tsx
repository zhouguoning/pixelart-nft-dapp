"use client"

import { useState, useMemo, useEffect } from "react"
import { RiImageLine } from "react-icons/ri"
import {
    useChainId,
    useWriteContract,
    useAccount,
    useWaitForTransactionReceipt,
    useReadContract,
} from "wagmi"
import { parseEther, formatEther } from "viem"
import {
    PIXEL_ART_ABI,
    PIXEL_ART_CONTRACT_ADDRESSES,
    CONTRACT_FUNCTIONS,
} from "@/config/customContract"
import { CgSpinner } from "react-icons/cg"
import { InputForm } from "./ui/InputField"
import PixelArtEditor from "./PixelArtEditor"

interface PixelArtNFTProps {
    contractAddress?: `0x${string}`
}

export default function PixelArtNFT({ contractAddress }: PixelArtNFTProps) {
    const account = useAccount()
    const chainId = useChainId()

    // Get contract address
    const nftContractAddress = useMemo(() => {
        if (contractAddress) return contractAddress
        return PIXEL_ART_CONTRACT_ADDRESSES[chainId] || null
    }, [chainId, contractAddress])

    const [activeTab, setActiveTab] = useState<"create" | "view" | "mint">("create")
    const [tokenId, setTokenId] = useState("")
    const [nftImageUrl, setNftImageUrl] = useState<string | null>(null)
    const [nftMetadata, setNftMetadata] = useState<any>(null)
    const [mintedTokenId, setMintedTokenId] = useState<string | null>(null)

    // Read platform fee
    const { data: platformFeeData } = useReadContract({
        abi: PIXEL_ART_ABI,
        address: nftContractAddress as `0x${string}`,
        functionName: CONTRACT_FUNCTIONS.PLATFORM_FEE,
        query: {
            enabled: !!nftContractAddress,
        },
    })

    // Read nextId to determine what the next token ID will be
    const { data: nextIdData } = useReadContract({
        abi: PIXEL_ART_ABI,
        address: nftContractAddress as `0x${string}`,
        functionName: CONTRACT_FUNCTIONS.NEXT_ID,
        query: {
            enabled: !!nftContractAddress,
        },
    })

    const platformFee = platformFeeData || 0n

    // Contract writing for minting new NFT
    const {
        data: mintNewHash,
        isPending: isMintNewPending,
        error: mintNewError,
        writeContractAsync: writeMintNewAsync,
    } = useWriteContract()

    // Contract writing for minting edition
    const {
        data: mintEditionHash,
        isPending: isMintEditionPending,
        error: mintEditionError,
        writeContractAsync: writeMintEditionAsync,
    } = useWriteContract()

    // Transaction receipts
    const {
        isLoading: isMintNewConfirming,
        isSuccess: isMintNewConfirmed,
        data: mintNewReceipt,
    } = useWaitForTransactionReceipt({
        confirmations: 1,
        hash: mintNewHash,
    })

    const {
        isLoading: isMintEditionConfirming,
        isSuccess: isMintEditionConfirmed,
        data: mintEditionReceipt,
    } = useWaitForTransactionReceipt({
        confirmations: 1,
        hash: mintEditionHash,
    })

    // Read contract for URI
    const {
        data: uriData,
        isLoading: isURILoading,
        error: uriError,
    } = useReadContract({
        abi: PIXEL_ART_ABI,
        address: nftContractAddress as `0x${string}`,
        functionName: CONTRACT_FUNCTIONS.URI,
        args: tokenId ? [BigInt(tokenId)] : undefined,
        query: {
            enabled: !!tokenId && !!nftContractAddress,
        },
    })

    // Read NFT details
    const { data: creatorData } = useReadContract({
        abi: PIXEL_ART_ABI,
        address: nftContractAddress as `0x${string}`,
        functionName: CONTRACT_FUNCTIONS.CREATORS,
        args: tokenId ? [BigInt(tokenId)] : undefined,
        query: {
            enabled: !!tokenId && !!nftContractAddress,
        },
    })

    const { data: editionPriceData } = useReadContract({
        abi: PIXEL_ART_ABI,
        address: nftContractAddress as `0x${string}`,
        functionName: CONTRACT_FUNCTIONS.EDITION_PRICES,
        args: tokenId ? [BigInt(tokenId)] : undefined,
        query: {
            enabled: !!tokenId && !!nftContractAddress,
        },
    })

    const { data: maxSupplyData } = useReadContract({
        abi: PIXEL_ART_ABI,
        address: nftContractAddress as `0x${string}`,
        functionName: CONTRACT_FUNCTIONS.MAX_SUPPLIES,
        args: tokenId ? [BigInt(tokenId)] : undefined,
        query: {
            enabled: !!tokenId && !!nftContractAddress,
        },
    })

    const { data: totalSupplyData } = useReadContract({
        abi: PIXEL_ART_ABI,
        address: nftContractAddress as `0x${string}`,
        functionName: CONTRACT_FUNCTIONS.TOTAL_SUPPLIES,
        args: tokenId ? [BigInt(tokenId)] : undefined,
        query: {
            enabled: !!tokenId && !!nftContractAddress,
        },
    })

    const { data: userBalance } = useReadContract({
        abi: PIXEL_ART_ABI,
        address: nftContractAddress as `0x${string}`,
        functionName: CONTRACT_FUNCTIONS.BALANCE_OF,
        args: account.address && tokenId ? [account.address, BigInt(tokenId)] : undefined,
        query: {
            enabled: !!account.address && !!tokenId && !!nftContractAddress,
        },
    })

    // Handle creating new pixel art NFT
    const handleMintNew = async (pixelDataHex: string, editionPrice: string, maxSupply: string) => {
        if (!nftContractAddress) return

        try {
            // Convert hex string to bytes
            const pixelDataBytes = ("0x" + pixelDataHex) as `0x${string}`
            
            // Validate it's 128 bytes (256 hex chars)
            if (pixelDataHex.length !== 256) {
                alert("Invalid pixel data length. Must be 128 bytes (256 hex characters).")
                return
            }

            const editionPriceWei = parseEther(editionPrice || "0")
            const maxSupplyBigInt = BigInt(maxSupply || "0")
            const totalCost = platformFee

            // Get the current nextId before minting (this will be the new token ID)
            // The contract does: uint256 id = nextId++, so id gets the current nextId value
            const currentNextId = nextIdData as bigint | undefined
            if (currentNextId) {
                setMintedTokenId(currentNextId.toString())
            }

            const gasLimit = chainId === 11155111 ? 10_000_000n : undefined

            const txHash = await writeMintNewAsync({
                abi: PIXEL_ART_ABI,
                address: nftContractAddress,
                functionName: CONTRACT_FUNCTIONS.MINT_NEW,
                args: [pixelDataBytes, editionPriceWei, maxSupplyBigInt],
                value: totalCost,
                gas: gasLimit,
            })
            console.log("Mint new transaction submitted:", txHash)
            console.log("Expected token ID:", mintedTokenId)
        } catch (error) {
            console.error("Error minting new NFT:", error)
        }
    }

    // Handle minting an edition
    const handleMintEdition = async () => {
        if (!nftContractAddress || !tokenId || !editionPriceData) return

        try {
            const editionPrice = editionPriceData as bigint
            const totalCost = editionPrice + platformFee

            const gasLimit = chainId === 11155111 ? 10_000_000n : undefined

            const txHash = await writeMintEditionAsync({
                abi: PIXEL_ART_ABI,
                address: nftContractAddress,
                functionName: CONTRACT_FUNCTIONS.MINT_EDITION,
                args: [BigInt(tokenId)],
                value: totalCost,
                gas: gasLimit,
            })
            console.log("Mint edition transaction submitted:", txHash)
        } catch (error) {
            console.error("Error minting edition:", error)
        }
    }

    // Process URI data to extract image
    useEffect(() => {
        if (uriData && !isURILoading && typeof uriData === "string") {
            try {
                // The URI is a data URI with JSON
                if (uriData.startsWith("data:application/json")) {
                    // Extract the JSON part
                    const jsonStr = uriData.replace("data:application/json;utf8,", "")
                    const metadata = JSON.parse(jsonStr)
                    setNftMetadata(metadata)

                    // Extract image from JSON
                    if (metadata.image) {
                        // Image is already a data URI SVG
                        setNftImageUrl(metadata.image)
                    }
                }
            } catch (error) {
                console.error("Error parsing URI:", error)
            }
        }
    }, [uriData, isURILoading])

    // Extract token ID from mint transaction
    useEffect(() => {
        if (isMintNewConfirmed && mintNewReceipt) {
            // Use the token ID we captured before minting
            if (mintedTokenId) {
                setTokenId(mintedTokenId)
                alert(`Pixel Art NFT #${mintedTokenId} created successfully!`)
                setActiveTab("view")
                setMintedTokenId(null) // Reset
            } else {
                alert("Pixel Art NFT created successfully! Check your wallet or view by token ID.")
                setActiveTab("view")
            }
        }
    }, [isMintNewConfirmed, mintNewReceipt, mintedTokenId])

    useEffect(() => {
        if (isMintEditionConfirmed) {
            alert("Edition minted successfully!")
        }
    }, [isMintEditionConfirmed])

    if (!nftContractAddress) {
        return (
            <div className="max-w-2xl min-w-full xl:min-w-lg w-full lg:mx-auto p-6 bg-white rounded-xl border-2 border-red-200">
                <p className="text-red-600">
                    Contract address not configured for chain ID {chainId}.
                </p>
            </div>
        )
    }

    const canMintEdition = editionPriceData && BigInt(editionPriceData) > 0n && 
                          (maxSupplyData === 0n || (totalSupplyData as bigint) < (maxSupplyData as bigint))
    const editionPrice = editionPriceData ? formatEther(editionPriceData as bigint) : "0"
    const mintEditionCost = editionPriceData && platformFee ? 
        formatEther((editionPriceData as bigint) + platformFee) : "0"

    return (
        <div className="max-w-4xl min-w-full w-full lg:mx-auto p-6 flex flex-col gap-6 bg-white rounded-xl border-2 border-purple-500 ring-4 ring-purple-500/25">
            <div className="flex items-center justify-between">
                <h2 className="text-2xl font-bold text-zinc-900">Pixel Art NFT</h2>
                <p className="text-sm text-zinc-500">
                    Contract: {nftContractAddress.slice(0, 6)}...{nftContractAddress.slice(-4)}
                </p>
            </div>

            {/* Tabs */}
            <div className="flex gap-2 border-b border-zinc-200">
                <button
                    onClick={() => setActiveTab("create")}
                    className={`px-4 py-2 font-medium transition-colors ${
                        activeTab === "create"
                            ? "border-b-2 border-purple-500 text-purple-600"
                            : "text-zinc-500 hover:text-zinc-700"
                    }`}
                >
                    Create
                </button>
                <button
                    onClick={() => setActiveTab("view")}
                    className={`px-4 py-2 font-medium transition-colors ${
                        activeTab === "view"
                            ? "border-b-2 border-purple-500 text-purple-600"
                            : "text-zinc-500 hover:text-zinc-700"
                    }`}
                >
                    View
                </button>
                <button
                    onClick={() => setActiveTab("mint")}
                    className={`px-4 py-2 font-medium transition-colors ${
                        activeTab === "mint"
                            ? "border-b-2 border-purple-500 text-purple-600"
                            : "text-zinc-500 hover:text-zinc-700"
                    }`}
                >
                    Mint Edition
                </button>
            </div>

            {/* Create Tab */}
            {activeTab === "create" && (
                <div>
                    {(isMintNewPending || isMintNewConfirming) && (
                        <div className="mb-4 p-4 bg-blue-50 border border-blue-200 rounded-lg">
                            <div className="flex items-center gap-2">
                                <CgSpinner className="animate-spin" size={20} />
                                <span>
                                    {isMintNewPending ? "Confirming in wallet..." : "Creating pixel art NFT..."}
                                </span>
                            </div>
                        </div>
                    )}
                    {mintNewError && (
                        <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-lg">
                            <p className="text-red-700">Error: {mintNewError.message}</p>
                        </div>
                    )}
                    <PixelArtEditor
                        onPixelDataReady={handleMintNew}
                        platformFee={platformFee}
                    />
                </div>
            )}

            {/* View Tab */}
            {activeTab === "view" && (
                <div className="space-y-4">
                    <InputForm
                        label="Token ID"
                        placeholder="Enter token ID"
                        value={tokenId}
                        onChange={(e) => setTokenId(e.target.value)}
                    />

                    {isURILoading && (
                        <div className="flex items-center justify-center p-8">
                            <CgSpinner className="animate-spin" size={24} />
                            <span className="ml-2">Loading NFT...</span>
                        </div>
                    )}

                    {uriError && (
                        <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
                            <p className="text-red-700">NFT not found or error loading</p>
                        </div>
                    )}

                    {nftImageUrl && nftMetadata && (
                        <div className="space-y-4">
                            <div className="border-2 border-zinc-300 rounded-lg p-4 bg-zinc-50 flex justify-center">
                                <img
                                    src={nftImageUrl}
                                    alt={nftMetadata.name || `Pixel Art #${tokenId}`}
                                    className="w-80 h-80"
                                    style={{
                                        imageRendering: "pixelated",
                                    }}
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div className="p-4 bg-zinc-50 rounded-lg">
                                    <p className="text-sm text-zinc-500">Name</p>
                                    <p className="font-semibold">{nftMetadata.name || "Unknown"}</p>
                                </div>
                                <div className="p-4 bg-zinc-50 rounded-lg">
                                    <p className="text-sm text-zinc-500">Creator</p>
                                    <p className="font-semibold text-xs">{creatorData?.toString().slice(0, 10)}...</p>
                                </div>
                                <div className="p-4 bg-zinc-50 rounded-lg">
                                    <p className="text-sm text-zinc-500">Edition Price</p>
                                    <p className="font-semibold">{editionPrice} ETH</p>
                                </div>
                                <div className="p-4 bg-zinc-50 rounded-lg">
                                    <p className="text-sm text-zinc-500">Supply</p>
                                    <p className="font-semibold">
                                        {totalSupplyData?.toString() || "0"} / {maxSupplyData === 0n ? "∞" : maxSupplyData?.toString()}
                                    </p>
                                </div>
                                {userBalance && Number(userBalance) > 0 && (
                                    <div className="p-4 bg-green-50 rounded-lg col-span-2">
                                        <p className="text-sm text-green-700">
                                            You own {userBalance.toString()} edition(s) of this NFT
                                        </p>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}
                </div>
            )}

            {/* Mint Edition Tab */}
            {activeTab === "mint" && (
                <div className="space-y-4">
                    <InputForm
                        label="Token ID"
                        placeholder="Enter token ID to mint an edition"
                        value={tokenId}
                        onChange={(e) => setTokenId(e.target.value)}
                    />

                    {tokenId && canMintEdition && (
                        <div className="p-6 bg-blue-50 border border-blue-200 rounded-lg space-y-4">
                            <div>
                                <p className="text-sm text-blue-700 font-medium">Edition Price: {editionPrice} ETH</p>
                                <p className="text-sm text-blue-700 font-medium">Platform Fee: {formatEther(platformFee)} ETH</p>
                                <p className="text-sm text-blue-700 font-bold mt-2">Total Cost: {mintEditionCost} ETH</p>
                            </div>
                            <button
                                onClick={handleMintEdition}
                                disabled={isMintEditionPending || isMintEditionConfirming}
                                className="w-full py-3 bg-purple-500 hover:bg-purple-600 text-white rounded-md font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                            >
                                {(isMintEditionPending || isMintEditionConfirming) && (
                                    <CgSpinner className="animate-spin" size={20} />
                                )}
                                {isMintEditionPending ? "Confirming..." : isMintEditionConfirming ? "Minting..." : "Mint Edition"}
                            </button>
                        </div>
                    )}

                    {tokenId && !canMintEdition && editionPriceData !== undefined && (
                        <div className="p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
                            <p className="text-yellow-700">
                                {BigInt(editionPriceData) === 0n
                                    ? "This NFT is not for sale (edition price is 0)"
                                    : maxSupplyData && totalSupplyData && BigInt(totalSupplyData) >= BigInt(maxSupplyData)
                                    ? "Max supply reached"
                                    : "Cannot mint edition"}
                            </p>
                        </div>
                    )}

                    {mintEditionError && (
                        <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
                            <p className="text-red-700">Error: {mintEditionError.message}</p>
                        </div>
                    )}
                </div>
            )}
        </div>
    )
}

