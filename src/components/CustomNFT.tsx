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
import { CUSTOM_NFT_ABI, CUSTOM_CONTRACT_ADDRESSES, CONTRACT_FUNCTIONS } from "@/config/customContract"
import { CgSpinner } from "react-icons/cg"
import { InputForm } from "./ui/InputField"

interface CustomNFTProps {
    // Optional: override contract address
    contractAddress?: `0x${string}`
}

export default function CustomNFT({ contractAddress }: CustomNFTProps) {
    const account = useAccount()
    const chainId = useChainId()

    // Get contract address - use provided one or from config based on chain
    const nftContractAddress = useMemo(() => {
        if (contractAddress) return contractAddress
        return CUSTOM_CONTRACT_ADDRESSES[chainId] || null
    }, [chainId, contractAddress])

    const [tokenId, setTokenId] = useState("")
    const [myTokenIds, setMyTokenIds] = useState<string[]>([])
    const [nftImageUrl, setNftImageUrl] = useState<string | null>(null)
    const [lastMintedTokenId, setLastMintedTokenId] = useState<string | null>(null)
    const [totalSupply, setTotalSupply] = useState<string | null>(null)

    // Contract writing for minting NFT
    const {
        data: mintHash,
        isPending: isMintPending,
        error: mintError,
        writeContractAsync: writeMintAsync,
    } = useWriteContract()

    // Transaction receipt for minting
    const {
        isLoading: isMintConfirming,
        isSuccess: isMintConfirmed,
        isError: isMintError,
        data: dataFromMintReceipt,
    } = useWaitForTransactionReceipt({
        confirmations: 1,
        hash: mintHash,
    })

    // Read contract for tokenURI
    const {
        data: tokenURIData,
        isLoading: isTokenURILoading,
        error: tokenURIError,
    } = useReadContract({
        abi: CUSTOM_NFT_ABI,
        address: nftContractAddress as `0x${string}`,
        functionName: CONTRACT_FUNCTIONS.TOKEN_URI,
        args: tokenId ? [BigInt(tokenId)] : undefined,
        query: {
            enabled: !!tokenId && !!nftContractAddress,
        },
    })

    // Read total supply if available
    const {
        data: totalSupplyData,
        isLoading: isTotalSupplyLoading,
    } = useReadContract({
        abi: CUSTOM_NFT_ABI,
        address: nftContractAddress as `0x${string}`,
        functionName: CONTRACT_FUNCTIONS.TOTAL_SUPPLY,
        query: {
            enabled: !!nftContractAddress,
        },
    })

    // Function to mint NFT
    async function handleMint() {
        if (!nftContractAddress) {
            console.error("Contract address not set")
            return
        }

        try {
            // Set gas limit based on chain - Sepolia has a lower block gas limit
            const gasLimit = chainId === 11155111 ? 10_000_000n : undefined

            const txHash = await writeMintAsync({
                abi: CUSTOM_NFT_ABI,
                address: nftContractAddress,
                functionName: CONTRACT_FUNCTIONS.MINT,
                args: [], // Update if your mint function takes parameters
                gas: gasLimit,
            })
            console.log("Mint transaction submitted:", txHash)
        } catch (error) {
            console.error("Error minting NFT:", error)
        }
    }

    // Read balance of NFTs owned by user
    const { data: balance } = useReadContract({
        abi: CUSTOM_NFT_ABI,
        address: nftContractAddress as `0x${string}`,
        functionName: CONTRACT_FUNCTIONS.BALANCE_OF,
        args: account.address ? [account.address] : undefined,
        query: {
            enabled: !!account.address && !!nftContractAddress,
        },
    })

    // Function to fetch all NFTs owned by this wallet
    // TODO: Implement logic to fetch all token IDs owned by the user
    // This depends on your contract's structure - you might need to:
    // 1. Iterate through token IDs from 0 to totalSupply and check ownerOf
    // 2. Use an indexed approach if your contract supports it
    // 3. Query events/logs for Transfer events
    useEffect(() => {
        if (balance && Number(balance) > 0) {
            console.log(`User owns ${balance} NFT(s)`)
            // Implement fetching logic here based on your contract
        }
    }, [balance])

    // Effect to process tokenURI data when it changes
    useEffect(() => {
        if (tokenURIData && !isTokenURILoading && typeof tokenURIData === "string") {
            const fetchMetadata = async () => {
                try {
                    // Handle different URI formats: HTTP, IPFS, data URIs
                    let url = tokenURIData

                    // Handle IPFS
                    if (tokenURIData.startsWith("ipfs://")) {
                        url = `https://ipfs.io/ipfs/${tokenURIData.replace("ipfs://", "")}`
                    }
                    // Handle data URIs (base64 encoded JSON)
                    else if (tokenURIData.startsWith("data:application/json")) {
                        const base64Data = tokenURIData.split(",")[1]
                        const jsonData = JSON.parse(atob(base64Data))
                        if (jsonData.image) {
                            setNftImageUrl(jsonData.image)
                            return
                        }
                    }

                    // Fetch HTTP/HTTPS URIs
                    if (url.startsWith("http")) {
                        const response = await fetch(url)
                        const metadata = await response.json()

                        // Get image URL from metadata (support various formats)
                        let imageUrl = metadata.image || metadata.image_url || metadata.imageUrl

                        // Handle IPFS in image field
                        if (imageUrl?.startsWith("ipfs://")) {
                            imageUrl = `https://ipfs.io/ipfs/${imageUrl.replace("ipfs://", "")}`
                        }

                        setNftImageUrl(imageUrl)
                    }
                } catch (error) {
                    console.error("Error fetching metadata:", error)
                    setNftImageUrl(null)
                }
            }

            fetchMetadata()
        }
    }, [tokenURIData, isTokenURILoading])

    // Effect to update total supply
    useEffect(() => {
        if (totalSupplyData) {
            setTotalSupply(totalSupplyData.toString())
        }
    }, [totalSupplyData])

    // Effect to persist input values in localStorage
    useEffect(() => {
        const savedTokenId = localStorage.getItem("customNftTokenId")
        if (savedTokenId) setTokenId(savedTokenId)
    }, [])

    useEffect(() => {
        localStorage.setItem("customNftTokenId", tokenId)
    }, [tokenId])

    // Effect to track the minted NFT from transaction receipt
    useEffect(() => {
        if (isMintConfirmed && mintHash && dataFromMintReceipt) {
            // Try to extract token ID from transaction receipt logs
            // This depends on your contract's event structure
            try {
                // Look for Transfer events or custom mint events
                const transferEvent = dataFromMintReceipt.logs.find((log: any) => 
                    log.topics && log.topics[0]?.toLowerCase().includes("transfer")
                )

                if (transferEvent && transferEvent.topics?.[3]) {
                    const hexTokenId = transferEvent.topics[3]
                    const intTokenId = parseInt(hexTokenId, 16)
                    setLastMintedTokenId(`Token ID: ${intTokenId}`)
                } else {
                    setLastMintedTokenId("NFT minted successfully!")
                }
            } catch (error) {
                console.error("Error parsing mint receipt:", error)
                setLastMintedTokenId("NFT minted successfully!")
            }
        }
    }, [isMintConfirmed, mintHash, dataFromMintReceipt])

    // Helper function for button content
    function getMintButtonContent() {
        if (isMintPending)
            return (
                <div className="flex items-center justify-center gap-2 w-full">
                    <CgSpinner className="animate-spin" size={20} />
                    <span>Confirming in wallet...</span>
                </div>
            )
        if (isMintConfirming)
            return (
                <div className="flex items-center justify-center gap-2 w-full">
                    <CgSpinner className="animate-spin" size={20} />
                    <span>Minting your NFT...</span>
                </div>
            )
        if (mintError || isMintError) {
            console.error("Mint error:", mintError || isMintError)
            return (
                <div className="flex items-center justify-center gap-2 w-full">
                    <span>Error minting NFT, see console.</span>
                </div>
            )
        }
        if (isMintConfirmed) {
            return "NFT minted successfully!"
        }
        return (
            <div className="flex items-center justify-center gap-2">
                <RiImageLine size={20} />
                <span>Mint NFT</span>
            </div>
        )
    }

    if (!nftContractAddress) {
        return (
            <div className="max-w-2xl min-w-full xl:min-w-lg w-full lg:mx-auto p-6 bg-white rounded-xl border-2 border-red-200">
                <p className="text-red-600">
                    Contract address not configured for chain ID {chainId}. Please update the contract address in the config.
                </p>
            </div>
        )
    }

    return (
        <div className="max-w-2xl min-w-full xl:min-w-lg w-full lg:mx-auto p-6 flex flex-col gap-6 bg-white rounded-xl ring-[4px] border-2 border-blue-500 ring-blue-500/25">
            <div className="flex items-center justify-between">
                <h2 className="text-xl font-semibold text-zinc-900">Custom NFT</h2>
                {totalSupply && (
                    <p className="text-sm text-zinc-500">Total Supply: {totalSupply}</p>
                )}
            </div>

            <div className="space-y-6">
                {/* Mint Section */}
                <div className="bg-white border border-zinc-300 rounded-lg p-4">
                    <h3 className="text-sm font-medium text-zinc-900 mb-3">Mint a New NFT</h3>
                    <p className="text-xs text-zinc-500 mb-3">
                        Contract: {nftContractAddress.slice(0, 6)}...{nftContractAddress.slice(-4)}
                    </p>

                    <button
                        className="cursor-pointer flex items-center justify-center w-full py-3 rounded-[9px] text-white transition-colors font-semibold relative border bg-blue-500 hover:bg-blue-600 border-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
                        onClick={handleMint}
                        disabled={isMintPending || isMintConfirming || !nftContractAddress}
                    >
                        {/* Gradient */}
                        <div className="absolute w-full inset-0 bg-gradient-to-b from-white/25 via-80% to-transparent mix-blend-overlay z-10 rounded-lg" />
                        {/* Inner shadow */}
                        <div className="absolute w-full inset-0 mix-blend-overlay z-10 inner-shadow rounded-lg" />
                        {/* White inner border */}
                        <div className="absolute w-full inset-0 mix-blend-overlay z-10 border-[1.5px] border-white/20 rounded-lg" />
                        {getMintButtonContent()}
                    </button>

                    {lastMintedTokenId && (
                        <div className="mt-4 p-3 bg-green-50 border border-green-200 rounded-lg">
                            <p className="text-sm text-green-700">
                                <span className="font-medium">Successfully minted!</span>
                                <br />
                                {lastMintedTokenId}
                            </p>
                        </div>
                    )}
                </div>

                {/* View NFT Section */}
                <div className="bg-white border border-zinc-300 rounded-lg p-4">
                    <h3 className="text-sm font-medium text-zinc-900 mb-3">View an NFT</h3>

                    <div className="flex gap-3">
                        <div className="flex-grow">
                            <InputForm
                                label="Token ID"
                                placeholder="Enter token ID"
                                value={tokenId}
                                onChange={e => setTokenId(e.target.value)}
                            />
                        </div>
                    </div>

                    {nftImageUrl && (
                        <div className="mt-4">
                            <div className="overflow-hidden rounded-lg border border-zinc-200">
                                <img
                                    src={nftImageUrl}
                                    alt={`NFT #${tokenId}`}
                                    className="w-full h-auto max-h-96 object-contain bg-zinc-50"
                                    onError={() => {
                                        console.error("Error loading NFT image")
                                        setNftImageUrl(null)
                                    }}
                                />
                            </div>
                            <p className="text-sm text-zinc-500 mt-2 text-center">NFT #{tokenId}</p>
                        </div>
                    )}

                    {tokenURIError && (
                        <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-lg">
                            <p className="text-sm text-red-700">
                                <span className="font-medium">Error:</span> Could not find NFT with this token ID
                            </p>
                        </div>
                    )}

                    {isTokenURILoading && (
                        <div className="mt-4 flex items-center justify-center">
                            <CgSpinner className="animate-spin" size={20} />
                            <span className="ml-2 text-sm text-zinc-500">Loading NFT...</span>
                        </div>
                    )}
                </div>
            </div>
        </div>
    )
}

